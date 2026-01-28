import { createRootRoute, Outlet } from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";
import RootProvider from "@/providers";
import { Toaster } from "@/components/atoms/sonner";
import "@/styles/globals.css";

export const Route = createRootRoute({
  component: RootLayout,
});

function RootLayout() {
  return (
    <RootProvider>
      {/* Mobile-first container with black bars on desktop */}
      <div className="min-h-screen bg-black flex justify-center">
        <div className="w-full max-w-md bg-background min-h-screen flex flex-col">
          <main className="flex-1">
            <Outlet />
          </main>
        </div>
      </div>
      <Toaster />
      <TanStackRouterDevtools />
    </RootProvider>
  );
}
