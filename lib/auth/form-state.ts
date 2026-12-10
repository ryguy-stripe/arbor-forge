export type AuthFormState = {
  error?: string;
  fieldErrors?: { name?: string; email?: string; password?: string };
  values?: { name?: string; email?: string };
};
