#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
GPS 干扰地图 —— 数据下载器
======================================================================
数据来自 https://gpsjam.org/（John Wiseman 做的 GPSJAM 地图，
数据源是 airplanes.live 和 ADS-B Exchange 的飞机 ADS-B 报告）。

gpsjam.org 的数据接口没开跨域（CORS），浏览器里直接 fetch 会被拦，
所以用这个脚本在本地把数据下回来，页面再从 data/gpsjam-data.js 里读。

用法（在这个目录下执行）：
    python download.py              # 下载最新一天
    python download.py 2026-12-19   # 下载指定日期
    python download.py --days 7     # 下载最近 7 天
"""

import gzip
import json
import os
import re
import sys
import urllib.request

BASE = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE, 'data')
JS_FILE = os.path.join(DATA_DIR, 'gpsjam-data.js')
MANIFEST_CACHE = os.path.join(DATA_DIR, 'manifest.json')

MANIFEST_URL = 'https://gpsjam.org/data/manifest.csv'
DAY_URL = 'https://gpsjam.org/data/merged/{date}-h3_4.csv'
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) gps-map-downloader'


def http_get(url, timeout=180):
    req = urllib.request.Request(url, headers={
        'User-Agent': UA,
        # 让服务器压 gzip：一天的 csv 从 1.1MB 变成 220KB，快很多
        'Accept-Encoding': 'gzip',
    })
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def fetch_dates():
    """从 manifest.csv 读有数据的日期（新的在前）"""
    raw = http_get(MANIFEST_URL, timeout=60)
    if raw[:2] == b'\x1f\x8b':
        raw = gzip.decompress(raw)
    dates = []
    for line in raw.decode('utf-8', 'replace').splitlines()[1:]:
        d = line.split(',')[0].strip()
        if re.match(r'^\d{4}-\d{2}-\d{2}$', d):
            dates.append(d)
    try:
        with open(MANIFEST_CACHE, 'w', encoding='utf-8') as f:
            json.dump({'dates': dates, 'manifest': raw.decode('utf-8', 'replace')}, f)
    except OSError:
        pass
    return dates[::-1]        # manifest 里是旧 → 新，倒过来才是「最新在前」


def fetch_day(date):
    """取一天的 h3 分辨率 4 的 CSV，返回 (hex, good, bad) 列表（只保留 bad > 0 的）"""
    raw = http_get(DAY_URL.format(date=date))
    if raw[:2] == b'\x1f\x8b':          # 服务器返回的是 gzip
        raw = gzip.decompress(raw)
    rows = []
    for line in raw.decode('utf-8', 'replace').splitlines()[1:]:
        p = line.split(',')
        if len(p) != 3:
            continue
        try:
            good, bad = int(p[1]), int(p[2])
        except ValueError:
            continue
        if bad > 0:                      # 全是「好飞机」的 hex 不画（和页面里的分级无关，省体积）
            rows.append([p[0], good, bad])
    return rows


def level_of(good, bad):
    """和页面里同一套分级：1 低（<2%） 2 中（2~10%） 3 高（>10%）"""
    if bad <= 0:
        return 0
    pct = 100.0 * (bad - 1) / (good + bad)
    if pct < 2:
        return 1
    if pct <= 10:
        return 2
    return 3


def pack_day(rows):
    """
    [[hex, good, bad], ...] → 紧凑串。
    每 6 个字符一个格子：中间 5 位格号 + 1 位级别（1/2/3）。
    res 4 的 H3 格号都是 84xxxxxffffffff，固定的首尾不存。
    """
    parts = []
    for hex_id, good, bad in rows:
        lvl = level_of(good, bad)
        if not lvl:
            continue
        if len(hex_id) == 15 and hex_id.startswith('84') and hex_id.endswith('ffffffff'):
            parts.append(hex_id[2:7] + str(lvl))
        else:
            raise ValueError('意外的 H3 格号格式：%s' % hex_id)
    return ''.join(parts)


def load_existing():
    """把 data/gpsjam-data.js 里已经有的日期读回来（重新生成时别丢老数据）"""
    if not os.path.exists(JS_FILE):
        return {}
    txt = open(JS_FILE, 'r', encoding='utf-8', errors='replace').read()
    m = re.search(r'window\.GPSJAM_DATA\s*=\s*(\{.*\})\s*;', txt, re.S)
    if not m:
        return {}
    try:
        return json.loads(m.group(1))
    except ValueError:
        return {}


def write_js(all_data):
    """写 data/gpsjam-data.js —— 用 <script> 加载，file:// 双击打开也能读"""
    os.makedirs(DATA_DIR, exist_ok=True)
    parts = []
    for date in sorted(all_data):
        v = all_data[date]
        # 已经是紧凑串的（以前打过包）就直接用；还是 [hex,good,bad] 的就打包
        packed = v if isinstance(v, str) else pack_day(v)
        parts.append('  "%s": "%s"' % (date, packed))
    js = (
        '/* 自动生成（download.py）：GPSJAM 每日数据（紧凑格式：5 位格号 + 1 位级别） */\n'
        'window.GPSJAM_DATA = {\n'
        + ',\n'.join(parts) + '\n'
        '};\n'
    )
    with open(JS_FILE, 'w', encoding='utf-8', newline='\n') as f:
        f.write(js)


def main(argv):
    days = None
    wanted = []
    i = 0
    while i < len(argv):
        a = argv[i]
        if a == '--days' and i + 1 < len(argv):
            days = int(argv[i + 1])
            i += 2
            continue
        if re.match(r'^\d{4}-\d{2}-\d{2}$', a):
            wanted.append(a)
        i += 1

    all_data = load_existing()

    # --repack：不联网，只把现有的数据重新打包（旧格式 → 紧凑格式）
    if '--repack' in argv:
        write_js(all_data)
        return 0

    if not wanted and days is None:
        days = 1

    if days is not None:
        print('正在读取日期列表 …')
        dates = fetch_dates()
        if not dates:
            print('拿不到日期列表（检查网络 / 能不能访问 gpsjam.org）')
            return 1
        wanted = dates[:days]

    for date in wanted:
        try:
            rows = fetch_day(date)
        except Exception as e:                                   # noqa: BLE001
            print('  %s 下载失败：%s' % (date, e))
            continue
        all_data[date] = rows
        print('  %s  %d 个 hex' % (date, len(rows)))

    write_js(all_data)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
