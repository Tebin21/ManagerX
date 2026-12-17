import { getApps, getApp } from '@react-native-firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInWithCredential,
  signOut as firebaseSignOut,
  GoogleAuthProvider,
  AppleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  reload,
  updateProfile,
  getIdToken,
  type Auth,
} from '@react-native-firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  writeBatch,
  onSnapshot,
  serverTimestamp,
  query,
  where,
  runTransaction,
  type Firestore,
} from '@react-native-firebase/firestore';

export const isFirebaseAvailable = true;

export { onAuthStateChanged, signInWithCredential, GoogleAuthProvider, AppleAuthProvider };
export { firebaseSignOut as signOut };
export { createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, reload, updateProfile, getIdToken };
export { collection, doc, getDoc, getDocs, setDoc, deleteDoc, writeBatch, onSnapshot, serverTimestamp, query, where, runTransaction };

export async function signInWithIdToken(idToken: string): Promise<{ user: any }> {
  const credential = GoogleAuthProvider.credential(idToken);
  return signInWithCredential(getFirebaseAuth(), credential);
}

export async function signInWithGoogleWeb(): Promise<{ user: any }> {
  throw new Error('signInWithGoogleWeb is only available on Web.');
}

export function getFirebaseAuth(): Auth {
  if (getApps().length === 0) {
    throw new Error(
      'Firebase native app "[DEFAULT]" is not initialized. The native build is missing ' +
        'or has a stale GoogleService-Info.plist/google-services.json. Rebuild the dev ' +
        'client (expo prebuild --clean + reinstall) — a Metro/JS reload alone cannot fix this.'
    );
  }
  return getAuth(getApp());
}

export function getFirebaseFirestore(): Firestore {
  if (getApps().length === 0) {
    throw new Error(
      'Firebase native app "[DEFAULT]" is not initialized. The native build is missing ' +
        'or has a stale GoogleService-Info.plist/google-services.json. Rebuild the dev ' +
        'client (expo prebuild --clean + reinstall) — a Metro/JS reload alone cannot fix this.'
    );
  }
  return getFirestore(getApp());
}
