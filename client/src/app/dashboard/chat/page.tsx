"use client";
import { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { apiFetch, getStoredUser, getToken, SOCKET_URL } from "@/lib/api";

export default function ChatPage() {
  const [channels, setChannels] = useState<any[]>([]);
  const [activeChannel, setActiveChannel] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [content, setContent] = useState("");
  const [codeSnippet, setCodeSnippet] = useState("");
  const socketRef = useRef<Socket | null>(null);
  const user = getStoredUser();

  useEffect(() => {
    apiFetch<any[]>("/chat/channels").then((chs) => {
      setChannels(chs);
      if (chs[0]) setActiveChannel(chs[0]);
    });

    const socket = io(SOCKET_URL, { auth: { token: getToken() } });
    socketRef.current = socket;
    socket.on("message:new", (msg) => {
      setMessages((prev) => [...prev, msg]);
    });
    return () => { socket.disconnect(); };
  }, []);

  useEffect(() => {
    if (!activeChannel) return;
    socketRef.current?.emit("channel:join", activeChannel.id);
    apiFetch<any[]>(`/chat/channels/${activeChannel.id}/messages`).then(setMessages);
  }, [activeChannel]);

  function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim() || !activeChannel) return;
    socketRef.current?.emit("message:send", {
      channelId: activeChannel.id,
      content,
      codeSnippet: codeSnippet.trim() || undefined,
    });
    setContent("");
    setCodeSnippet("");
  }

  async function convertToTask(msgId: string) {
    if (!activeChannel?.workspaceId) return alert("Switch to a workspace channel to convert messages into tasks.");
    await apiFetch(`/chat/messages/${msgId}/convert-to-task`, {
      method: "POST",
      body: JSON.stringify({ workspaceId: activeChannel.workspaceId }),
    });
    alert("Converted chat message into workspace task!");
  }

  const canPost = activeChannel?.type !== "ANNOUNCEMENT" || ["ADMIN", "HR_MANAGER"].includes(user?.role || "");

  return (
    <div className="grid h-[82vh] grid-cols-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-r border-slate-200 p-3">
        <div className="mb-3 text-xs font-bold uppercase text-slate-500">Channels</div>
        <div className="space-y-1">
          {channels.map((ch) => (
            <button
              key={ch.id}
              onClick={() => setActiveChannel(ch)}
              className={`w-full rounded-lg px-3 py-2 text-left text-sm ${
                activeChannel?.id === ch.id ? "bg-indigo-600 text-white" : "hover:bg-slate-100"
              }`}
            >
              # {ch.name || ch.type}
            </button>
          ))}
        </div>
      </div>

      <div className="col-span-3 flex flex-col">
        <div className="border-b border-slate-200 px-4 py-3 font-semibold">
          {activeChannel ? `# ${activeChannel.name}` : "Select a channel"}
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.map((m) => (
            <div key={m.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">{m.isBot ? "Standup Bot" : m.sender?.fullName}</span>
                {activeChannel?.workspaceId && (
                  <button onClick={() => convertToTask(m.id)} className="text-xs font-medium text-indigo-600 hover:underline">
                    Convert to Task
                  </button>
                )}
              </div>
              <p className="mt-1 text-sm text-slate-800">{m.content}</p>
              {m.codeSnippet && (
                <pre className="mt-2 rounded bg-slate-900 p-2 text-xs text-emerald-300">{m.codeSnippet}</pre>
              )}
            </div>
          ))}
        </div>

        {canPost ? (
          <form onSubmit={sendMessage} className="space-y-2 border-t border-slate-200 p-3">
            <div className="flex gap-2">
              <input
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write a message..."
                className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Send</button>
            </div>
            <input
              value={codeSnippet}
              onChange={(e) => setCodeSnippet(e.target.value)}
              placeholder="Optional code snippet..."
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-xs"
            />
          </form>
        ) : (
          <div className="border-t bg-slate-50 p-3 text-center text-xs text-slate-500">
            Announcements channel is read-only for employees.
          </div>
        )}
      </div>
    </div>
  );
}
