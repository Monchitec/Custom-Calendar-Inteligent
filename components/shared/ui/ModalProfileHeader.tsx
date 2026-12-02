"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { ProfileIcon } from "@/components/shared/ui/ProfileIcon";
import { cn } from "@/lib/cn";
import { getProfileSlotClasses } from "@/lib/themes";
import type { Profile } from "@/types/calendar";

function ProfileAvatarMini({
  profile,
  size = "sm",
}: {
  profile: Profile;
  size?: "sm" | "md";
}) {
  const slot = getProfileSlotClasses(profile.colorSlot);
  return (
    <span
      className={cn(
        "border-border/70 flex shrink-0 items-center justify-center overflow-hidden rounded-full border shadow-2xs",
        size === "md" ? "h-10 w-10" : "h-6 w-6",
        slot.iconBg,
      )}
    >
      {profile.customImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={profile.customImage}
          alt={profile.name}
          className="h-full w-full object-cover"
        />
      ) : (
        <ProfileIcon
          name={profile.icon}
          className={size === "md" ? "h-4.5 w-4.5" : "h-3.5 w-3.5"}
        />
      )}
    </span>
  );
}

export function ModalProfileHeader({
  title,
  profiles,
  selectedProfile,
  onSelect,
}: {
  title: string;
  profiles: Profile[];
  selectedProfile: Profile;
  onSelect: (profileId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const hasMultipleProfiles = profiles.length > 1;
  const slot = getProfileSlotClasses(selectedProfile.colorSlot);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div className="flex items-center gap-3">
      <div className="relative shrink-0">
        <ProfileAvatarMini profile={selectedProfile} size="md" />
        <span
          aria-hidden="true"
          className={cn(
            "border-surface absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2",
            slot.dot,
          )}
        />
      </div>

      <div className="min-w-0">
        <span className="text-foreground block truncate text-base leading-tight font-bold tracking-tight sm:text-[17px]">
          {title}
        </span>

        {!hasMultipleProfiles ? (
          <span className="text-muted-foreground mt-0.5 flex items-center gap-1 text-xs font-medium">
            <span>Para</span>
            <span className="text-foreground truncate font-semibold">
              {selectedProfile.name}
            </span>
          </span>
        ) : (
          <div ref={containerRef} className="relative mt-0.5 inline-flex">
            <button
              type="button"
              onClick={() => setOpen((prev) => !prev)}
              aria-expanded={open}
              aria-haspopup="listbox"
              aria-label={`Cambiar perfil: ${selectedProfile.name}`}
              className="text-muted-foreground hover:bg-muted/80 hover:text-foreground -ml-1.5 inline-flex cursor-pointer items-center gap-1 rounded-lg px-1.5 py-0.5 text-xs font-medium transition-colors"
            >
              <span>Para</span>
              <span className="text-foreground max-w-36 truncate font-semibold">
                {selectedProfile.name}
              </span>
              <ChevronDown
                className={cn(
                  "text-muted-foreground h-3.5 w-3.5 shrink-0 transition-transform",
                  open && "rotate-180",
                )}
              />
            </button>

            {open && (
              <div
                role="listbox"
                aria-label="Seleccionar perfil"
                className="border-border bg-card absolute top-full left-0 z-30 mt-1.5 min-w-52 rounded-2xl border p-1.5 shadow-xl"
              >
                {profiles.map((p) => {
                  const active = p.id === selectedProfile.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        onSelect(p.id);
                        setOpen(false);
                      }}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm transition-colors",
                        active
                          ? "bg-primary-soft text-primary font-bold"
                          : "text-foreground hover:bg-card-hover font-medium",
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <ProfileAvatarMini profile={p} size="sm" />
                        <span className="truncate">{p.name}</span>
                      </span>
                      {active && <Check className="h-4 w-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
