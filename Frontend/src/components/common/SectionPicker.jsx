import { FilterSelect } from '@/components/ui';

/** Picks one of the instructor's sections; value is the section _id. */
export function SectionPicker({ sections, value, onChange, label = 'Class' }) {
  return (
    <FilterSelect
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      options={sections.map((s) => ({ value: s._id, label: `${s.course.code} · ${s.course.title} · Sec ${s.name}` }))}
    />
  );
}
