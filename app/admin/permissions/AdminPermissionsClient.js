"use client";

import Link from "next/link";
import { KeyRound } from "lucide-react";
import { PERMISSION_GROUPS } from "@/constants/permissions";
import { Badge, Card, CardHeader, CardTitle } from "@/components/ui";

export default function AdminPermissionsClient() {
  return (
    <section className="space-y-6">
      <p className="max-w-3xl text-xs sm:text-sm text-[#77796D]">
        These are the registered permission keys accepted by the system. Assign
        them to staff roles from{" "}
        <Link href="/admin/roles" className="font-semibold text-[#606B45] hover:underline">
          Roles Management
        </Link>
        . New permission keys are defined centrally in application code.
      </p>

      <div className="grid gap-4 xl:grid-cols-2">
        {PERMISSION_GROUPS.map((group) => (
          <Card key={group.key}>
            <CardHeader>
              <CardTitle className="text-sm">
                <KeyRound className="h-4 w-4 text-[#606B45]" />
                {group.label}
              </CardTitle>
              <Badge variant="neutral" size="xs">
                {group.permissions.length} keys
              </Badge>
            </CardHeader>
            <ul className="divide-y divide-[#F1EEE4]">
              {group.permissions.map((permission) => (
                <li
                  key={permission.key}
                  className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="text-sm text-[#414B30]">{permission.label}</span>
                  <code className="rounded-md bg-[#F7F5EC] px-2 py-0.5 font-mono text-xs text-[#606B45]">
                    {permission.key}
                  </code>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </section>
  );
}
