import { ChatMessage } from './api.service';

export interface ConversationSummary {
  partnerId: number;
  partner: { Id?: number; User_name?: string; Avatar?: string } | null;
  lastMessage: ChatMessage;
  messages: ChatMessage[];
  unreadCount: number;
}

export function groupByPartner(messages: ChatMessage[], meId: number | null): ConversationSummary[] {
  const map = new Map<number, ConversationSummary>();

  for (const m of messages) {
    const sid = Number((m as any).Sender_id ?? m.senderId ?? 0);
    const rid = Number((m as any).Receiver_id ?? m.receiverId ?? 0);
    const createdAt = (m as any).CreateAt ?? m.createdAt ?? '';

    // Determine partner id (the other user in the conversation)
    const partnerId = meId !== null && sid === meId ? rid : sid;

    const partnerObj = sid === partnerId ? (m as any).sender : (m as any).receiver;

    const existing = map.get(partnerId);
    const normalizedMsg = { ...m, createdAt: String(createdAt) } as ChatMessage;
    const isUnread = (normalizedMsg.status === false || (m as any).Status === false) && rid === meId;

    if (!existing) {
      map.set(partnerId, {
        partnerId,
        partner: partnerObj || (m as any).sender || (m as any).receiver || null,
        lastMessage: normalizedMsg,
        messages: [normalizedMsg],
        unreadCount: isUnread ? 1 : 0,
      });
    } else {
      existing.messages.push(normalizedMsg);
      // update lastMessage if this one is newer
      try {
        if (new Date(String(createdAt)).getTime() > new Date(String(existing.lastMessage.createdAt)).getTime()) {
          existing.lastMessage = normalizedMsg;
        }
      } catch (e) {
        // ignore parse errors
      }
      if (isUnread) existing.unreadCount += 1;
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    return new Date(b.lastMessage.createdAt).getTime() - new Date(a.lastMessage.createdAt).getTime();
  });
}
