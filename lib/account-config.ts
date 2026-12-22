/**
 * The Supabase project that holds accounts. Both values are public by design: the database rules in
 * supabase/migrations decide who can see what. While they are empty, sign-in stays hidden.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY ?? '';
export const accountsOpen = Boolean(SUPABASE_URL && SUPABASE_KEY);
/** Shown on the privacy page, for questions and requests about personal data. */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? '';
