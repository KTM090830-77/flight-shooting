/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export default function App() {
  return (
    <main className="fixed inset-0 w-screen h-screen bg-black overflow-hidden">
      <iframe
        src="/game/index.html"
        title="The Unsung Ace"
        className="w-full h-full border-0 block bg-black"
        allow="autoplay; pointer-lock"
      />
    </main>
  );
}
