import { useState } from 'react';
import { RouterProvider } from 'react-router';
import { createAppRouter } from './router';

export default function App() {
  const [router] = useState(createAppRouter);
  return <RouterProvider router={router} />;
}
