import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon, Spinner } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import { useSearch } from '@/queries';
import { useAuth } from '@/context/AuthContext';
import { PATHS, toPath } from '@/config/paths';

function linkFor(kind, item, role) {
  if (kind === 'courses') return role === 'student' ? toPath(PATHS.student.course, { courseId: item._id }) : role === 'admin' ? PATHS.admin.courses : PATHS.instructor.home;
  if (kind === 'assessments') return role === 'student' ? toPath(PATHS.student.assignment, { assessmentId: item._id }) : toPath(PATHS.instructor.gradingWorkspace, { assessmentId: item._id });
  return role === 'student' ? `${PATHS.student.resources}?q=${encodeURIComponent(item.title)}` : PATHS.instructor.resources;
}

const GROUPS = [
  ['courses', 'Courses', 'book'],
  ['assessments', 'Assessments', 'clipboard'],
  ['resources', 'Resources', 'folder'],
];

/** Global search (Ctrl/⌘ + K). */
export function GlobalSearch() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const debounced = useDebounce(q, 250);
  const result = useSearch(debounced);
  const ref = useRef(null);
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const { user } = useAuth();
  const listId = useId();

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    const onDoc = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDoc);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDoc);
    };
  }, []);

  const go = (to) => {
    setOpen(false);
    setQ('');
    navigate(to);
  };

  const data = result.data;
  const total = data ? GROUPS.reduce((n, [k]) => n + (data[k]?.length ?? 0), 0) : 0;
  const isMac = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform);

  return (
    <div ref={ref} style={{ position: 'relative', width: 'min(420px, 40vw)' }}>
      <Icon name="search" size={16} style={{ position: 'absolute', left: 12, top: 11, color: 'var(--c-subtle)' }} />
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-expanded={open && q.length >= 2}
        aria-controls={listId}
        aria-label="Search courses, assessments and resources"
        placeholder="Search courses, assignments, resources"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        style={{ width: '100%', height: 38, padding: '0 64px 0 36px', border: '1px solid var(--c-control)', borderRadius: 10, background: 'var(--c-surface-2)', fontSize: 'var(--fs-base)' }}
      />
      <kbd style={{ position: 'absolute', right: 10, top: 9, fontSize: 11, border: '1px solid var(--c-control)', borderRadius: 6, padding: '1px 6px', background: '#fff', color: 'var(--c-muted)', fontFamily: 'inherit' }}>
        {isMac ? '⌘' : 'Ctrl'} K
      </kbd>
      {open && q.trim().length >= 2 && (
        <div id={listId} role="listbox" aria-label="Search results" style={{ position: 'absolute', top: 'calc(100% + 6px)', left: 0, right: 0, background: '#fff', border: '1px solid var(--c-line)', borderRadius: 12, boxShadow: 'var(--shadow-md)', zIndex: 'var(--z-dropdown)', maxHeight: 420, overflowY: 'auto', padding: 6 }}>
          {result.isPending ? (
            <Spinner label="Searching" />
          ) : result.isError ? (
            <p className="small danger-text" style={{ padding: 12 }}>
              Search failed. Try again.
            </p>
          ) : total === 0 ? (
            <p className="small muted" style={{ padding: 12 }}>
              No results for “{debounced}”.
            </p>
          ) : (
            GROUPS.map(([key, label, icon]) =>
              data[key]?.length ? (
                <div key={key}>
                  <div className="small muted" style={{ padding: '8px 10px 4px', fontWeight: 600 }}>
                    {label}
                  </div>
                  {data[key].map((item) => (
                    <button
                      key={item._id}
                      type="button"
                      role="option"
                      aria-selected="false"
                      onClick={() => go(linkFor(key, item, user?.role))}
                      style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '8px 10px', borderRadius: 8, textAlign: 'left' }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--c-neutral-bg)')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    >
                      <Icon name={icon} size={16} style={{ color: 'var(--c-subtle)' }} />
                      <span className="grow truncate">{item.title}</span>
                      {item.code && <span className="small muted">{item.code}</span>}
                    </button>
                  ))}
                </div>
              ) : null,
            )
          )}
        </div>
      )}
    </div>
  );
}
