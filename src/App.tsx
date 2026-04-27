import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Send, Gamepad2, Zap, Trophy, Info, MessageSquare,
  Sparkles, Menu, X, RefreshCcw, Target, Plus, Paperclip,
  LogOut, LogIn, PanelLeftClose, PanelLeft, PlusCircle
} from 'lucide-react';
import Markdown from 'react-markdown';
import { chatWithSplashy } from './services/gemini';
import { useAuth } from './lib/AuthContext';
import { fetchChats, fetchMessages, createChat, updateChatTitle, addMessage, ChatThread } from './lib/chatService';

interface Message {
  role: 'user' | 'model';
  text: string;
  fileData?: {
    mimeType: string;
    data: string;
  };
}

export default function App() {
  const { user, loading: authLoading, login, logout } = useAuth();
  
  const [chats, setChats] = useState<ChatThread[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  
  const [input, setInput] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  
  const [sidebarOpen, setSidebarOpen] = useState(false);
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showLanding = messages.length === 0 && !activeChatId;

  // Load chats on user change
  useEffect(() => {
    if (user) {
      loadChats();
    } else {
      setChats([]);
      setActiveChatId(null);
      setMessages([]);
    }
  }, [user]);

  // Load messages when activeChatId changes
  useEffect(() => {
    if (activeChatId) {
      loadMessages(activeChatId);
    } else {
      setMessages([]);
    }
  }, [activeChatId]);

  useEffect(() => {
    if (scrollRef.current) {
      setTimeout(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
      }, 10);
    }
  }, [messages, isTyping, showLanding, sidebarOpen]);

  const loadChats = async () => {
    try {
      const fetched = await fetchChats();
      setChats(fetched);
    } catch (err) {
      console.error("Failed to load chats", err);
    }
  };

  const loadMessages = async (chatId: string) => {
    try {
      const fetched = await fetchMessages(chatId);
      // Map to local message format
      setMessages(fetched.map(m => ({
        role: m.role,
        text: m.text,
        fileData: m.fileData
      })));
    } catch (err) {
      console.error("Failed to load messages", err);
    }
  };

  const handleNewChat = () => {
    setActiveChatId(null);
    setMessages([]);
    if (window.innerWidth < 1024) setSidebarOpen(false);
  };

  const handleSubmit = async (e?: React.FormEvent, overrideInput?: string) => {
    e?.preventDefault();
    const finalInput = overrideInput || input.trim();
    if ((!finalInput && !selectedFile) || isTyping) return;

    let userMessageText = finalInput;
    let fileData: Message['fileData'] = undefined;

    if (selectedFile) {
      userMessageText = userMessageText ? `${userMessageText}\n\n[Attached File: ${selectedFile.name}]` : `[Attached File: ${selectedFile.name}]`;
      try {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve((reader.result as string).split(',')[1]);
          reader.onerror = reject;
          reader.readAsDataURL(selectedFile);
        });
        fileData = {
          mimeType: selectedFile.type || 'application/octet-stream',
          data: base64
        };
      } catch (err) {
        console.error("Failed to read file", err);
      }
    }

    setInput('');
    setSelectedFile(null);
    
    // Add locally immediately for responsiveness
    setMessages(prev => [...prev, { role: 'user', text: userMessageText, fileData }]);
    setIsTyping(true);

    let currentChatId = activeChatId;

    try {
      // 1. If logged in and new chat, persist it
      if (user && !currentChatId) {
        currentChatId = await createChat(userMessageText.slice(0, 30) || "New Chat");
        setActiveChatId(currentChatId);
      }

      // 2. Persist user message
      if (user && currentChatId) {
        await addMessage(currentChatId, 'user', userMessageText, fileData);
        // refresh list to show correct title
        loadChats();
      }

      // 3. Initiate model streaming
      let fullResponse = '';
      setMessages(prev => [...prev, { role: 'model', text: '' }]);
      
      const stream = chatWithSplashy([...messages, { role: 'user', text: userMessageText, fileData }]);
      for await (const chunk of stream) {
        fullResponse += chunk;
        setMessages(prev => {
          const updated = [...prev];
          updated[updated.length - 1].text = fullResponse;
          return updated;
        });
      }

      // 4. Persist model message
      if (user && currentChatId) {
        await addMessage(currentChatId, 'model', fullResponse);
      }

    } catch (error) {
      console.error('Chat error:', error);
      setMessages(prev => {
        const updated = [...prev];
        updated[updated.length - 1].text = "Ouch! My wave trail snapped. 🌊 Try sending that again, I hit a triple spike!";
        return updated;
      });
    } finally {
      setIsTyping(false);
    }
  };

  const handleQuickPrompt = (text: string) => {
    handleSubmit(undefined, text);
  };

  const quickPrompts = [
    { label: "Tips for 2.2 Swing", icon: <Zap className="w-4 h-4" /> },
    { label: "Best Starter Demons", icon: <Trophy className="w-4 h-4" /> },
    { label: "How to practice wave?", icon: <Target className="w-4 h-4" /> },
    { label: "Bloodlust strategy", icon: <Gamepad2 className="w-4 h-4" /> },
  ];

  return (
    <div className="flex h-screen overflow-hidden font-sans selection:bg-gd-green/30 selection:text-white bg-[#000]">
      {/* Dynamic Background inside main content area instead of global fixed, 
          so it stays behind everything cleanly */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(44,255,0,0.05),transparent_70%)]" />
        <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')]" />
        
        <AnimatePresence>
          {Array.from({ length: 8 }).map((_, i) => (
            <motion.div
              key={i}
              initial={{ x: Math.random() * 100 + "%", y: "110%", rotate: 0, opacity: 0.1 }}
              animate={{ y: "-10%", rotate: 360 }}
              transition={{ duration: 15 + Math.random() * 20, repeat: Infinity, ease: "linear", delay: i * 2 }}
              className="absolute w-12 h-12 border-2"
              style={{ left: (i * 15) + "%", borderColor: 'rgba(44, 255, 0, 0.3)' }}
            />
          ))}
        </AnimatePresence>
      </div>

      {/* Sidebar */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSidebarOpen(false)}
              className="fixed inset-0 bg-black/60 z-40 lg:hidden backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", bounce: 0, duration: 0.3 }}
              className="fixed lg:static inset-y-0 left-0 w-72 bg-[#09090b]/95 backdrop-blur-xl border-r border-white/5 z-50 flex flex-col pt-4 pb-6"
            >
              <div className="px-4 pb-4 border-b border-white/5 flex items-center justify-between">
                <button 
                  onClick={handleNewChat}
                  className="flex-1 flex items-center gap-2 bg-gd-green/10 hover:bg-gd-green/20 text-gd-green border border-gd-green/20 rounded-xl px-4 py-2.5 transition-all text-sm font-bold justify-center"
                >
                  <PlusCircle className="w-4 h-4" /> New Chat
                </button>
                <button 
                  onClick={() => setSidebarOpen(false)}
                  className="ml-3 p-2 rounded-lg hover:bg-white/10 lg:hidden"
                >
                  <X className="w-5 h-5 text-gray-400" />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
                {!user ? (
                  <div className="flex flex-col items-center justify-center h-40 text-center px-4 space-y-4 text-gray-400">
                    <MessageSquare className="w-8 h-8 opacity-20" />
                    <p className="text-sm">Sign in to save and sync your chats across devices.</p>
                  </div>
                ) : chats.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-40 text-center px-4 space-y-4 text-gray-500">
                    <p className="text-sm">No chats yet.</p>
                  </div>
                ) : (
                  chats.map(chat => (
                    <button
                      key={chat.id}
                      onClick={() => {
                        setActiveChatId(chat.id);
                        if(window.innerWidth < 1024) setSidebarOpen(false);
                      }}
                      className={`w-full text-left px-4 py-3 rounded-xl text-sm transition-all truncate flex items-center gap-3 ${
                        activeChatId === chat.id 
                          ? 'bg-white/10 text-white font-medium' 
                          : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
                      }`}
                    >
                      <MessageSquare className={`w-4 h-4 shrink-0 ${activeChatId === chat.id ? 'text-gd-green' : 'opacity-50'}`} />
                      <span className="truncate">{chat.title}</span>
                    </button>
                  ))
                )}
              </div>

              <div className="px-4 pt-4 border-t border-white/5">
                {user ? (
                  <div className="flex items-center justify-between bg-black/40 p-3 rounded-xl border border-white/5">
                    <div className="flex flex-col truncate pr-2">
                      <span className="text-sm text-white font-medium truncate">{user.displayName || 'GD Player'}</span>
                      <span className="text-xs text-gray-500 truncate">{user.email}</span>
                    </div>
                    <button 
                      onClick={logout}
                      className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-colors"
                      title="Log Out"
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={login}
                    disabled={authLoading}
                    className="w-full flex items-center justify-center gap-2 bg-white text-black hover:bg-gray-200 rounded-xl px-4 py-3 transition-colors text-sm font-bold"
                  >
                    {authLoading ? <div className="w-4 h-4 border-2 border-black/20 border-t-black rounded-full animate-spin" /> : <LogIn className="w-4 h-4" />}
                    Log In with Google
                  </button>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full relative z-10 min-w-0">
        
        {/* Header */}
        <header className="sticky top-0 z-30 bg-gemini-bg/80 backdrop-blur-xl border-b border-white/5 p-4 shrink-0">
          <div className="flex items-center gap-3">
             <button 
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="p-2 -ml-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
                title="Toggle Sidebar"
              >
                {sidebarOpen ? <PanelLeftClose className="w-5 h-5" /> : <PanelLeft className="w-5 h-5" />}
              </button>
            <div 
              className="flex items-center gap-3 cursor-pointer group"
              onClick={handleNewChat}
              title="New Chat"
            >
              <div className="w-8 h-8 flex items-center justify-center p-1 group-hover:scale-110 transition-transform">
                <Sparkles className="text-gd-green w-full h-full" />
              </div>
              <h1 className="text-lg font-bold tracking-tight text-white/90 truncate hidden sm:block">
                Splashy <span className="text-gd-green font-black">AI</span>
              </h1>
            </div>
            <div className="flex-1" />
          </div>
        </header>

        <main className="flex-1 flex flex-col overflow-hidden relative">
          <div className="flex-1 flex flex-col w-full overflow-hidden">
            <AnimatePresence mode="wait">
              {showLanding ? (
                <motion.div 
                  key="landing"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex-1 flex flex-col items-center justify-center text-center px-4 md:px-6 max-w-4xl mx-auto space-y-8 md:space-y-12 py-10 w-full overflow-y-auto"
                >
                  <div className="space-y-4 md:space-y-6">
                    <motion.div
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.8 }}
                    >
                       <h2 className="text-4xl md:text-6xl font-medium tracking-tight bg-gradient-to-r from-gd-green via-gd-blue to-gd-pink bg-clip-text text-transparent pb-2">
                        Expert GD Coaching <br />
                        Powered by 2026 Intelligence
                      </h2>
                    </motion.div>
                    <p className="text-gray-400 text-lg md:text-xl font-light leading-relaxed">
                      The ultimate 2026 destination for Geometry Dash mastery. <br className="hidden md:block" />
                      Ask anything—physics, progression, or the current meta.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl px-4">
                    {quickPrompts.map((prompt, i) => (
                      <motion.button
                        key={i}
                        whileHover={{ backgroundColor: "rgba(255,255,255,0.05)" }}
                        onClick={() => handleQuickPrompt(prompt.label)}
                        className="flex flex-col p-4 md:p-5 bg-white/[0.02] border border-white/10 rounded-3xl transition-all text-left group"
                      >
                        <div className="p-2 bg-gd-green/10 rounded-xl text-gd-green w-fit mb-3 group-hover:bg-gd-green/20 transition-colors">
                          {prompt.icon}
                        </div>
                        <span className="font-medium text-sm text-gray-300">{prompt.label}</span>
                      </motion.button>
                    ))}
                  </div>
                </motion.div>
              ) : (
                <div 
                  ref={scrollRef}
                  key="chat"
                  className="flex-1 overflow-y-auto px-4 md:px-6 py-8 space-y-10 scroll-smooth max-w-4xl mx-auto w-full"
                >
                  {messages.map((message, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex gap-4 md:gap-6"
                    >
                      <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-1">
                        {message.role === 'user' ? (
                          <div className="w-8 h-8 rounded-full bg-gd-blue/20 flex items-center justify-center text-gd-blue font-bold text-xs uppercase">
                            {user?.displayName ? user.displayName.charAt(0) : <Target className="w-4 h-4" />}
                          </div>
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center">
                            <Sparkles className="w-4 h-4 text-gd-green" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        {message.fileData && (
                           <div className="mb-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-gray-300">
                             <Paperclip className="w-3.5 h-3.5 text-gd-green" />
                             Attached File
                           </div>
                        )}
                        <div className="prose prose-invert prose-sm max-w-none prose-p:leading-loose prose-code:bg-white/10 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-headings:font-semibold prose-headings:text-gd-green prose-pre:bg-black/30 break-words">
                          <Markdown>{message.text.replace(/\\[Attached File:.*?\\]/g, '')}</Markdown>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                  {isTyping && (
                    <motion.div 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex gap-4 md:gap-6 pl-1"
                    >
                      <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center shrink-0">
                        <Sparkles className="w-4 h-4 text-gd-green animate-pulse" />
                      </div>
                      <div className="flex gap-1.5 items-center mt-3">
                        <div className="w-1.5 h-1.5 bg-gd-green/40 rounded-full animate-bounce [animation-delay:-0.3s]" />
                        <div className="w-1.5 h-1.5 bg-gd-green/40 rounded-full animate-bounce [animation-delay:-0.15s]" />
                        <div className="w-1.5 h-1.5 bg-gd-green/40 rounded-full animate-bounce" />
                      </div>
                    </motion.div>
                  )}
                </div>
              )}
            </AnimatePresence>
          </div>

          {/* Input Area */}
          <div className="px-4 py-4 md:px-8 md:pb-6 md:pt-4 w-full bg-gemini-bg/90 backdrop-blur-sm shadow-[0_-20px_40px_rgba(19,19,20,0.8)] z-10 shrink-0 border-t border-white/5">
            <form onSubmit={handleSubmit} className="max-w-3xl mx-auto w-full group relative">
              
              <AnimatePresence>
                {selectedFile && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="absolute -top-14 left-4 bg-[#2a2b2c] border border-white/10 rounded-xl px-4 py-2 flex items-center gap-3 shadow-lg"
                  >
                    <Paperclip className="w-4 h-4 text-gd-green" />
                    <span className="text-sm text-gray-200 truncate max-w-[200px]">{selectedFile.name}</span>
                    <button 
                      type="button" 
                      onClick={() => setSelectedFile(null)}
                      className="p-1 hover:bg-white/10 rounded-full transition-colors ml-2"
                    >
                      <X className="w-4 h-4 text-gray-400 hover:text-white" />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className={`relative flex items-stretch bg-black/40 border border-white/10 group-hover:border-white/20 focus-within:border-white/20 pl-2 pr-2 py-1.5 shadow-xl transition-all ${selectedFile ? 'rounded-b-3xl rounded-tr-3xl rounded-tl-sm' : 'rounded-3xl'}`}>
                
                <input 
                  type="file" 
                  ref={fileInputRef}
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="hidden"
                  accept="image/*,.pdf,.txt"
                />
                
                <div className="flex flex-col justify-end">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="p-2.5 rounded-full text-gray-400 hover:text-white hover:bg-white/5 transition-all shrink-0 mb-0.5"
                    title="Upload file"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>

                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmit();
                    }
                  }}
                  placeholder="Ask Splashy anything..."
                  className="flex-1 bg-transparent border-none outline-none text-base placeholder:text-gray-500 font-normal w-full text-white px-3 py-3 resize-none max-h-32 focus:ring-0 leading-relaxed"
                  disabled={isTyping}
                  rows={1}
                />
                
                <div className="flex flex-col justify-end">
                  <button
                    type="submit"
                    disabled={(!input.trim() && !selectedFile) || isTyping}
                    className={`p-2.5 rounded-full transition-all flex items-center justify-center shrink-0 mb-0.5 ${(input.trim() || selectedFile) && !isTyping ? 'bg-gd-green text-black hover:bg-gd-green/90' : 'bg-white/5 text-gray-500'}`}
                  >
                    <Send className="w-4 h-4 translate-x-[1px] translate-y-[1px]" />
                  </button>
                </div>
              </div>
            </form>
            
            <div className="flex flex-col items-center gap-1 mt-4">
               <p className="text-[10px] text-gray-500 font-medium tracking-[0.2em] uppercase">Free Expert Service • 2026 Premium Edition</p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
