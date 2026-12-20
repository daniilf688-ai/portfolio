import { createClient, SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase: SupabaseClient | null =
  url && key && url !== 'https://YOUR_PROJECT.supabase.co'
    ? createClient(url, key)
    : null

export const syncEnabled = !!supabase

// Схема для Supabase (создать в SQL Editor):
// см. planner-app/supabase/schema.sql
//
// Примечание: в MVP данные сохраняются локально (localStorage) и работают офлайн.
// Когда Supabase настроен, сюда добавляется синхронизация по user_id.
