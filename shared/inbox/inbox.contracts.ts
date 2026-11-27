export const inboxChannels = ['web', 'messenger', 'instagram', 'whatsapp'] as const;
export type InboxChannel = (typeof inboxChannels)[number];
export type MetaChannel = Exclude<InboxChannel, 'web'>;
export type MessageDelivery =
  'received' | 'sending' | 'sent' | 'failed' | 'unknown' | 'delivered' | 'read';
export interface InboxThread {
  id: string;
  channel: InboxChannel;
  contactName: string;
  status: 'open' | 'closed';
  lastMessageAt: string;
  lastInboundAt: string | null;
  unread: number;
  quotationId: string | null;
  customerId: string | null;
  customerReference?: string | null;
  customerAvatar?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
  leadId: string | null;
  leadReference?: string | null;
  directCustomerId: string | null;
  lastMessageBody?: string | null;
  lastMessageDirection?: 'incoming' | 'outgoing' | null;
}
export interface InboxMessage {
  id: string;
  direction: 'incoming' | 'outgoing';
  body: string;
  delivery: MessageDelivery;
  createdAt: string;
}

export interface IncomingMessagePreview {
  id: string;
  threadId: string;
  channel: InboxChannel;
  contactName: string;
  preview: string;
  unread: boolean;
  createdAt: string;
  customerAvatar?: string | null;
}
