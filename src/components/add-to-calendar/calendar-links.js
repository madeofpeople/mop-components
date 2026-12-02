function date(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value)) {
    throw new Error('Calendar dates must be UTC timestamps with seconds.');
  }
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().replace('.000Z', 'Z') !== value) {
    throw new Error('Invalid calendar date.');
  }
  return parsed;
}

function format(dateValue) {
  return dateValue.toISOString().replace(/[-:]|\.\d{3}/g, '');
}

function escapeText(value) {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');
}

function fold(line) {
  const encoder = new TextEncoder();
  let result = '';
  let length = 0;
  for (const character of line) {
    const bytes = encoder.encode(character).length;
    if (length + bytes > 75) {
      result += '\r\n ';
      length = 1;
    }
    result += character;
    length += bytes;
  }
  return result;
}

export function calendarLinks(event, now = new Date()) {
  const start = date(event.start);
  const end = date(event.end);
  if (end <= start || !event.uid) {
    throw new Error('Calendar event requires a UID and an end after its start.');
  }
  const url = event.url ? new URL(event.url) : null;
  if (url && !['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Calendar event URL must use HTTP or HTTPS.');
  }
  const description = String(event.description || '');
  const location = String(event.location || '');
  const title = String(event.title || '');
  const details = [description, url?.href].filter(Boolean).join('\n\n');
  const google = new URL('https://calendar.google.com/calendar/render');
  google.search = new URLSearchParams({
    action: 'TEMPLATE', text: title, dates: `${format(start)}/${format(end)}`,
    details, location,
  }).toString();
  const outlook = new URL('https://outlook.office.com/calendar/0/deeplink/compose');
  outlook.search = new URLSearchParams({
    path: '/calendar/action/compose', rru: 'addevent', subject: title,
    startdt: start.toISOString(), enddt: end.toISOString(), body: details, location,
  }).toString();
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Made of People//Add to Calendar//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${escapeText(String(event.uid))}`,
    `DTSTAMP:${format(now)}`,
    `DTSTART:${format(start)}`,
    `DTEND:${format(end)}`,
    `SUMMARY:${escapeText(title)}`,
    ...(description ? [`DESCRIPTION:${escapeText(description)}`] : []),
    ...(location ? [`LOCATION:${escapeText(location)}`] : []),
    ...(url ? [`URL:${url.href}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return { google: google.href, outlook: outlook.href, ics: `${lines.map(fold).join('\r\n')}\r\n` };
}
