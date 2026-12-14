/* 两个分站共用日更档案。链接按收录期次定位，页面只把原文发布日期标成首发。 */
(() => {
  'use strict';
  const issue = new URLSearchParams(location.search).get('issue');
  const status = document.getElementById('status');
  const retry = document.getElementById('retry');
  const article = document.querySelector('article');
  const originTitle = document.title;

  /** 校验实际日历日期，避免将无效的 2 月 30 日等值归入下一期。 */
  function validDay(day) {
    if (typeof day !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(day)) return false;
    const t = Date.parse(day + 'T00:00:00Z');
    return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === day;
  }

  /** 仅接受日更文件中已有的纯文本和 HTTPS 原文，不把查询参数当作正文或跳转地址。 */
  function sourceOf(news) {
    if (!validDay(news?.date) || news.date > issue) return null;
    if (![news.title, news.summary, news.impact, news.source, news.url]
        .every(value => typeof value === 'string' && value.trim())) return null;
    try {
      const url = new URL(news.url);
      return url.protocol === 'https:' && !url.username && !url.password ? url : null;
    } catch {
      return null;
    }
  }

  /** 首次访问和手动重试时只加载同源公开档案。缺期时保留原网址，避免把别期内容误标为本期。 */
  async function load() {
    retry.hidden = true;
    if (!validDay(issue)) {
      status.textContent = '期次无效，请回到近期学习动态重新选择。';
      return;
    }
    status.textContent = '正在读取本期动态…';
    try {
      const response = await fetch('../signal-learning-lab/start/daily.json', {
        cache: 'no-cache', mode: 'same-origin'
      });
      if (!response.ok) throw new Error('档案暂时不可用');
      const {entries} = await response.json();
      if (!Array.isArray(entries)) throw new Error('档案格式错误');
      const news = entries.find(item => item?.date === issue)?.news;
      const source = sourceOf(news);
      if (!source) {
        status.textContent = issue.replaceAll('-', '.') + ' 这一期没有可查看的行业消息，请回到近期学习动态查看其他内容。';
        return;
      }
      document.title = news.title + ' · ' + originTitle;
      // 将问句中的短分句作为一个排版单位。窄屏下长分句仍可按文字自然换行。
      const heading = article.querySelector('h1');
      for (const clause of news.title.split(/(?<=[，。！？；])/u)) {
        const phrase = document.createElement('span');
        phrase.textContent = clause;
        heading.append(phrase);
      }
      document.getElementById('publisher').textContent = news.source;
      const published = article.querySelector('time');
      published.dateTime = news.date;
      published.textContent = news.date.replaceAll('-', '.');
      document.getElementById('summary').textContent = news.summary;
      document.getElementById('impact').textContent = news.impact;
      const link = document.getElementById('source');
      link.href = source.href;
      link.title = source.hostname;
      status.hidden = true;
      article.hidden = false;
      document.dispatchEvent(new Event('river-industry-loaded'));
    } catch {
      status.textContent = '暂时无法读取本期动态，请检查网络后重试。';
      retry.hidden = false;
    }
  }
  retry.addEventListener('click', load);
  load();
})();
