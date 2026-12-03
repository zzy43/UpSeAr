/* 工作项目 · 0. 配置
   ------------------------------------------------------------------
   换 bucket 只改这里。和 z/01 写笔记用的是同一个 bucket，只是文件不同。
   · 整份数据：OSS.bucket / OSS.region / OSS.file
   · 附件：都放在 FILE_PREFIX 目录下（原文件名，重名就是覆盖）
   所有脚本通过 window.P 共享，加载顺序见 index.html。 */

window.P = window.P || {};

(function (P) {
  'use strict';

  P.OSS = {
    bucket: 'datarestore',
    region: 'oss-cn-hangzhou',
    file: '项目.json'
  };
  P.FILE_PREFIX = 'files/';

  /** bucket + region → https://bucket.oss-cn-hangzhou.aliyuncs.com */
  P.ossBase = function () {
    const b = String(P.OSS.bucket || '').trim().replace(/\/+$/, '');
    if (/^https?:\/\//i.test(b)) return b;                       // bucket 里粘了整段网址
    if (/^[\w-]+(\.[\w-]+)+$/.test(b)) return 'https://' + b;
    let host = String(P.OSS.region || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    if (!host) return '';
    if (!host.includes('.')) host += '.aliyuncs.com';
    if (b && host.indexOf(b + '.') !== 0) host = b + '.' + host;
    return 'https://' + host;
  };

  /** 对象 key → 完整网址（路径逐段编码） */
  P.keyUrl = function (key) {
    return P.ossBase() + '/' + String(key).split('/').map(encodeURIComponent).join('/');
  };

  /** 整份 JSON 的地址 */
  P.objUrl = function () { return P.keyUrl(P.OSS.file); };
})(window.P);
