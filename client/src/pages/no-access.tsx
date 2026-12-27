import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Lock } from "lucide-react";

/** Pass 57 (C5.10): a screen the signed-in role may not open. */
export default function NoAccess() {
  return (
    <div className="p-6">
      <Card className="mx-auto max-w-md" data-testid="card-no-access">
        <CardContent className="py-10 text-center">
          <Lock className="mx-auto mb-3 h-8 w-8 text-muted-foreground/40" />
          <h1 className="text-lg font-semibold">Your role can't open this screen</h1>
          <p className="mt-1 text-sm text-muted-foreground">An admin can change what your role may do in Settings, under Roles.</p>
          <Link href="/"><Button variant="outline" className="mt-4">Go to my start page</Button></Link>
        </CardContent>
      </Card>
    </div>
  );
}
