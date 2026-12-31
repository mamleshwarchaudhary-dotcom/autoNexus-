import { apiRequest } from './api.ts';

export interface RazorpayOrderPayload {
  keyId: string;
  orderId: string;
  amountPaise: number;
  currency: string;
  name: string;
  description: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
}

interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (resp: unknown) => void) => void;
    };
  }
}

let scriptPromise: Promise<boolean> | null = null;

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => {
      scriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });
  return scriptPromise;
}

export async function openRazorpayCheckout(
  order: RazorpayOrderPayload,
  paymentId: number,
): Promise<{ verified: boolean; message: string }> {
  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    return {
      verified: false,
      message: 'Unable to load Razorpay Checkout script. Check your connection and try again.',
    };
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (res: { verified: boolean; message: string }) => {
      if (!settled) {
        settled = true;
        resolve(res);
      }
    };

    const rzp = new window.Razorpay!({
      key: order.keyId,
      amount: order.amountPaise,
      currency: order.currency,
      name: order.name,
      description: order.description,
      order_id: order.orderId,
      prefill: order.prefill || {},
      theme: { color: '#0b5fff' },
      modal: {
        ondismiss: () =>
          finish({
            verified: false,
            message: 'Checkout dismissed before completion. Your booking remains pending payment.',
          }),
      },
      handler: async (resp: RazorpaySuccessResponse) => {
        try {
          const verified = await apiRequest<{ ok: boolean; message: string }>(
            '/api/payments/razorpay/verify',
            {
              method: 'POST',
              body: JSON.stringify({
                paymentRecordId: paymentId,
                razorpay_order_id: resp.razorpay_order_id,
                razorpay_payment_id: resp.razorpay_payment_id,
                razorpay_signature: resp.razorpay_signature,
              }),
            },
          );
          finish({
            verified: Boolean(verified.ok),
            message: verified.message || 'Payment verified successfully.',
          });
        } catch (err) {
          finish({
            verified: false,
            message: err instanceof Error ? err.message : 'Payment verification failed.',
          });
        }
      },
    });

    rzp.on('payment.failed', () => {
      finish({
        verified: false,
        message: 'Razorpay payment failed. No funds were captured.',
      });
    });

    rzp.open();
  });
}
