/** Course code tag with a stable colour accent per course (index derived from the code). */
export function CourseCode({ code }) {
  let h = 0;
  for (let i = 0; i < (code ?? '').length; i += 1) h = (h * 17 + code.charCodeAt(i)) >>> 0;
  return (
    <span
      style={{
        fontSize: 11.5,
        fontWeight: 700,
        letterSpacing: '0.02em',
        padding: '2px 7px',
        borderRadius: 5,
        borderLeft: `3px solid var(--course-${h % 5})`,
        background: '#F3F5F9',
        color: 'var(--c-text)',
        whiteSpace: 'nowrap',
      }}
    >
      {code}
    </span>
  );
}
