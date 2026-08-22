"use client";

import Link from "next/link";
import { LogOut, Menu, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { logoutAction } from "@/features/auth/actions";
import { SidebarNav } from "./sidebar-nav";
import type { Profile } from "@/types/database";

function initials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function Topbar({ profile }: { profile: Profile }) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b bg-background/80 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-3">
        <Sheet>
          <SheetTrigger render={<Button variant="ghost" size="icon" className="md:hidden" />}>
            <Menu className="h-5 w-5" />
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0 pt-6">
            <div className="px-6 pb-6 text-sm font-semibold tracking-tight">Attendance</div>
            <SidebarNav role={profile.role} />
          </SheetContent>
        </Sheet>
        <span className="text-sm font-medium text-muted-foreground md:hidden">Attendance</span>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger className="flex items-center gap-2 rounded-full">
          <Avatar className="h-8 w-8">
            <AvatarFallback className="text-xs">{initials(profile.full_name)}</AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <div className="px-1.5 py-1">
            <p className="text-sm font-medium">{profile.full_name}</p>
            <p className="text-xs font-normal text-muted-foreground">{profile.email}</p>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem render={<Link href="/profile" className="flex items-center gap-2" />}>
            <UserCog className="h-4 w-4" />
            Edit Profile
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <form action={logoutAction}>
            <DropdownMenuItem
              render={<button type="submit" className="flex w-full items-center gap-2" />}
              nativeButton
            >
              <LogOut className="h-4 w-4" />
              Log out
            </DropdownMenuItem>
          </form>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
