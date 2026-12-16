import { createContext } from 'react';

export interface ToastApi {
  /** Shows a short confirmation using the action's verb, e.g. "Reading saved". */
  show: (message: string) => void;
}

export const ToastContext = createContext<ToastApi | null>(null);
