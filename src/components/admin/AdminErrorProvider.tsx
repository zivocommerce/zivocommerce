"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import AdminErrorDialog from "./AdminErrorDialog";

const ErrorContext = createContext<(message: string) => void>(() => {});

export const useAdminError = () => useContext(ErrorContext);

export default function AdminErrorProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [messages, setMessages] = useState<string[]>([]);
  const report = useCallback((message: string) => {
    setMessages((queue) =>
      queue.includes(message) ? queue : [...queue, message],
    );
  }, []);
  return (
    <ErrorContext.Provider value={report}>
      {children}
      {messages.length > 0 && (
        <AdminErrorDialog
          message={messages[0]}
          onClose={() => setMessages((queue) => queue.slice(1))}
        />
      )}
    </ErrorContext.Provider>
  );
}
