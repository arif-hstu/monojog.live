declare module "web-push" {
  export type PushSubscription = { endpoint: string; keys: { p256dh: string; auth: string } };
  export function generateVAPIDKeys(): { publicKey: string; privateKey: string };
  export function setVapidDetails(subject: string, publicKey: string, privateKey: string): void;
  export function sendNotification(
    sub: PushSubscription,
    payload?: string | Buffer | null,
    options?: { TTL?: number; urgency?: "very-low" | "low" | "normal" | "high"; topic?: string },
  ): Promise<{ statusCode: number }>;
}
