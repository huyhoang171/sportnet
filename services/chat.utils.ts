import { ChatMessage } from './api.service';

export interface ConversationSummary {
  partnerId: number;
  partner: { Id?: number; Fullname?: string; Avatar?: string } | null;
  lastMessage: {
    content: string;
    createdAt: string;
    senderId: number;
  };
  hasUnread: boolean;
  lastActivity: string;
}

export function groupByPartner(messages: ChatMessage[], meId: number | null): ConversationSummary[] {
  const map = new Map<number, ConversationSummary>();

  for (const m of messages) {
    const sid = Number((m as any).Sender_id ?? m.senderId ?? 0);
    const rid = Number((m as any).Receiver_id ?? m.receiverId ?? 0);
    const createdAt = (m as any).CreateAt ?? m.createdAt ?? '';

    // Determine partner id (the other user in the conversation)
    const partnerId = meId !== null && sid === meId ? rid : sid;

    const partnerObj = sid === partnerId ? m.sender : m.receiver;

    const existing = map.get(partnerId);
    const normalizedMsg = { ...m, createdAt: String(createdAt) } as ChatMessage;
    const isUnread = (normalizedMsg.status === false || (m as any).Status === false) && rid === meId;

    const lastMessage = {
      content: m.content,
      createdAt: String(createdAt),
      senderId: sid
    };

    if (!existing) {
      map.set(partnerId, {
        partnerId,
        partner: partnerObj || { Id: partnerId, Fullname: `User ${partnerId}`, Avatar: '' },
        lastMessage,
        hasUnread: isUnread,
        lastActivity: String(createdAt),
      });
    } else {
      // update lastMessage if this one is newer
      try {
        if (new Date(String(createdAt)).getTime() > new Date(String(existing.lastMessage.createdAt)).getTime()) {
          existing.lastMessage = lastMessage;
          existing.lastActivity = String(createdAt);
        }
      } catch (e) {
        // ignore parse errors
      }
      if (isUnread) existing.hasUnread = true;
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    return new Date(b.lastActivity).getTime() - new Date(a.lastActivity).getTime();
  });
}
