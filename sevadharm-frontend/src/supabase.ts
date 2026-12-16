import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables in React frontend.');
}

if (supabaseAnonKey.includes('your_')) {
  console.warn('VITE_SUPABASE_ANON_KEY is still a placeholder in .env; live Supabase queries and auth will fail.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);