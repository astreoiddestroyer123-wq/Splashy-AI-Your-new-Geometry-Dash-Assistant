import { collection, doc, addDoc, getDocs, setDoc, query, orderBy, where, serverTimestamp, getDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, auth } from './firebase';

export interface ChatThread {
  id: string;
  title: string;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  createdAt: Date;
  fileData?: {
    mimeType: string;
    data: string;
  };
}

export async function createChat(title: string): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error("Must be logged in to create chat");
  const path = 'chats';
  const chatRef = doc(collection(db, path));
  
  try {
    const newChat = {
      title,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(chatRef, newChat);
    return chatRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
    throw err;
  }
}

export async function updateChatTitle(chatId: string, title: string) {
  const path = `chats/${chatId}`;
  try {
    await updateDoc(doc(db, 'chats', chatId), {
      title,
      updatedAt: serverTimestamp()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}

export async function fetchChats(): Promise<ChatThread[]> {
  const user = auth.currentUser;
  if (!user) return [];
  const path = 'chats';
  try {
    const q = query(
      collection(db, path), 
      where('ownerId', '==', user.uid),
      orderBy('updatedAt', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({
      id: d.id,
      title: d.data().title,
      ownerId: d.data().ownerId,
      createdAt: d.data().createdAt?.toDate() || new Date(),
      updatedAt: d.data().updatedAt?.toDate() || new Date(),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    throw err;
  }
}

export async function fetchMessages(chatId: string): Promise<ChatMessage[]> {
  const path = `chats/${chatId}/messages`;
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'asc')
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({
      id: d.id,
      role: d.data().role,
      text: d.data().text,
      createdAt: d.data().createdAt?.toDate() || new Date(),
      fileData: d.data().fileData,
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    throw err;
  }
}

export async function addMessage(chatId: string, role: 'user' | 'model', text: string, fileData?: { mimeType: string; data: string; }): Promise<void> {
  const path = `chats/${chatId}/messages`;
  try {
    const msg: any = {
      role,
      text,
      createdAt: serverTimestamp(),
    };
    if (fileData) {
      msg.fileData = fileData;
    }
    await addDoc(collection(db, path), msg);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
    throw err;
  }
}
