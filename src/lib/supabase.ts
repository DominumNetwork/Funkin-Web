import { createClient } from '@supabase/supabase-js';
import { auth } from './firebase';

const SUPABASE_URL = 'https://fedylpohdgvmvbdfodex.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_tyCizm4n2x4tLC90HClDrA_4euo76xI';

export const supabasePublic = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  accessToken: async () => {
    try {
      return (await auth.currentUser?.getIdToken()) ?? null;
    } catch {
      return null;
    }
  },
});

export async function uploadAssetToSupabase(
  file: File | Blob,
  folder: string,
  fileName?: string
): Promise<string> {
  const ext =
    fileName?.split('.').pop()?.replace(/[^a-z0-9]/gi, '') ||
    (file instanceof File ? file.name.split('.').pop()?.replace(/[^a-z0-9]/gi, '') : '') ||
    'bin';
  const safePath = `${folder}/${crypto.randomUUID()}.${ext}`;

  const { error } = await supabase.storage.from('mod-assets').upload(safePath, file, {
    contentType: file.type || 'application/octet-stream',
    upsert: false,
  });

  if (error) {
    throw error;
  }

  return supabase.storage.from('mod-assets').getPublicUrl(safePath).data.publicUrl;
}
