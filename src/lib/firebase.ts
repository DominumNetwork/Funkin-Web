import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, signOut } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { supabase } from './supabase';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

export const loginWithGoogle = async () => {
  const provider = new GoogleAuthProvider();
  try {
    const result = await signInWithPopup(auth, provider);
    const user = result.user;

    const { data: existing } = await supabase
      .from('users')
      .select('userId')
      .eq('userId', user.uid)
      .maybeSingle();

    if (!existing) {
      const now = new Date().toISOString();
      await supabase.from('users').insert({
        userId: user.uid,
        username: user.displayName || 'Anonymous User',
        avatarUrl: user.photoURL || '',
        status: 'active',
        role: user.email === 'dominumnetwork@gmail.com' ? 'owner' : 'member',
        emailVerified: user.emailVerified,
        createdAt: now,
        updatedAt: now,
      });
    }
    return user;
  } catch (error) {
    console.error('Error in loginWithGoogle', error);
    throw error;
  }
};

export const logout = () => signOut(auth);
