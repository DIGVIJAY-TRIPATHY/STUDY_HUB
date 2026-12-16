import { useCallback, useState } from 'react';

/**
 * Minimal form state + Zod validation.
 *   const form = useForm(schema, initialValues);
 *   <TextField {...form.field('title')} />
 *   form.handleSubmit(async (values) => ...)
 * Server field errors (ApiError.fieldErrors) can be applied with form.setErrors().
 */
export function useForm(schema, initialValues) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const setValue = useCallback((name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e));
  }, []);

  const validate = useCallback(() => {
    const result = schema.safeParse(values);
    if (result.success) {
      setErrors({});
      return result.data;
    }
    const next = {};
    result.error.issues.forEach((issue) => {
      const k = issue.path.join('.');
      if (!next[k]) next[k] = issue.message;
    });
    setErrors(next);
    return null;
  }, [schema, values]);

  /**
   * Validates, then calls onValid(values). Server field errors are mapped onto fields;
   * every error is also passed to onError (e.g. to show a toast). Never rethrows.
   */
  const handleSubmit = (onValid, onError) => async (e) => {
    e?.preventDefault?.();
    const data = validate();
    if (!data) return;
    setSubmitting(true);
    try {
      await onValid(data);
    } catch (err) {
      const fieldErrors = err?.fieldErrors ?? {};
      if (Object.keys(fieldErrors).length) setErrors(fieldErrors);
      onError?.(err);
    } finally {
      setSubmitting(false);
    }
  };

  const field = (name) => ({
    name,
    value: values[name] ?? '',
    error: errors[name],
    onChange: (e) => setValue(name, e.target.value),
  });

  const reset = useCallback((next = initialValues) => {
    setValues(next);
    setErrors({});
  }, [initialValues]);

  return { values, errors, setValue, setValues, setErrors, field, handleSubmit, submitting, reset, validate };
}
