export function renderTemplate(template, ctx = {}) {
  return String(template || '').replace(/\{(user|username|mention|server|count|id)\}/g, (match, key) => {
    switch (key) {
      case 'user':
      case 'mention':
        return ctx.mention || '';
      case 'username':
        return ctx.username || '';
      case 'server':
        return ctx.server || '';
      case 'count':
        return String(ctx.count ?? '');
      case 'id':
        return ctx.id || '';
      default:
        return match;
    }
  });
}

export function truncate(value, max = 2000) {
  const text = String(value || '');
  return text.length <= max ? text : `${text.slice(0, Math.max(0, max - 3))}...`;
}

export function shortDate(ms) {
  return new Date(ms).toLocaleString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}
