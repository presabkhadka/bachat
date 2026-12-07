export type SmsInboxModuleEvents = {
  /** Fired when the native receiver stored new bank SMS. Carries no content. */
  onSms: () => void;
};

export type PendingSms = {
  nativeId: number;
  sender: string;
  body: string;
  receivedAt: number;
};
