import React from 'react';

const lines = {
  arrow: <path d="M3 12h17m-7-7 7 7-7 7" />,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M9.25 9a2.8 2.8 0 0 1 5.52.65c0 2.4-2.77 2.3-2.77 4.35M12 17h.01" /></>,
  search: <><circle cx="10" cy="10" r="6.75" /><path d="m15 15 6 6" /></>,
  close: <path d="m5 5 14 14M19 5 5 19" />,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M7 3v4m10-4v4M3 10h18M7 15h3" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 6.5V12l3.5 2" /></>,
  location: <><path d="M19.5 10c0 5.3-7.5 11.7-7.5 11.7S4.5 15.3 4.5 10a7.5 7.5 0 1 1 15 0Z" /><circle cx="12" cy="10" r="2.6" /></>,
  star: <path d="M12 2c1 6.5 3.5 9 10 10-6.5 1-9 3.5-10 10-1-6.5-3.5-9-10-10 6.5-1 9-3.5 10-10Z" />,
  down: <path d="m6 9 6 6 6-6" />,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" /></>,
  book: <path d="M12 6C9 3.8 5.5 3.6 2 5v14c3.5-1.4 7-1.2 10 1 3-2.2 6.5-2.4 10-1V5c-3.5-1.4-7-1.2-10 1v14" />
};

export function Icon({ name, size = 20 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{lines[name]}</svg>;
}

export function MoonMark() {
  return <svg className="salon-moon" width="36" height="36" viewBox="0 0 40 40" fill="currentColor" aria-hidden="true">
    <path d="M19 2.6a17.4 17.4 0 1 0 18 22A15.65 15.65 0 0 1 19 2.6Zm-4 2A16.8 16.8 0 0 0 34 28 16 16 0 0 1 15 4.6Z" fillRule="evenodd" />
    <path d="M26 4c.6 6.9 1.8 8.4 8 9-6.2.6-7.4 2.1-8 9-.7-6.9-1.9-8.4-8-9 6.1-.6 7.3-2.1 8-9ZM35 14.6c.35 3 .85 3.4 3.5 3.9-2.65.5-3.15.9-3.5 3.9-.35-3-.85-3.4-3.5-3.9 2.65-.5 3.15-.9 3.5-3.9Z" />
  </svg>;
}
