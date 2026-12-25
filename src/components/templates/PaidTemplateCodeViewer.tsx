"use client";

import { TemplateCodeViewer } from "./TemplateCodeViewer";

export interface PaidTemplateCodeViewerProps {
  templateName: string;
  previewComponent: React.ReactNode;
  clientCode: string;
  serverCode?: string;
  moduleCode?: string;
  previewOnly?: boolean;
}

export function PaidTemplateCodeViewer({
  templateName,
  previewComponent,
  clientCode,
  serverCode,
  moduleCode,
  previewOnly = false,
}: PaidTemplateCodeViewerProps) {
  return (
    <div>
      {previewOnly && (
        <p role="note" className="mb-3 rounded-lg bg-surface-raised px-3 py-2 text-xs text-text-muted">
          Preview only — Copy Code copies these 25 lines only. Purchase to unlock the full Luau source.
        </p>
      )}
      <TemplateCodeViewer
        templateName={templateName}
        previewComponent={previewComponent}
        clientCode={clientCode}
        serverCode={serverCode}
        moduleCode={moduleCode}
        defaultTab="client"
      />
    </div>
  );
}
