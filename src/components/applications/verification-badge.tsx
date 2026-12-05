import { Badge } from "@/components/ui/badge";

export function VerificationBadge({
  status,
}: {
  status: string;
}) {
  if (status === "verified") {
    return <Badge variant="mint">Verified</Badge>;
  }
  if (status === "missing") {
    return <Badge variant="warn">Missing</Badge>;
  }
  return <Badge variant="outline">Unverified</Badge>;
}
