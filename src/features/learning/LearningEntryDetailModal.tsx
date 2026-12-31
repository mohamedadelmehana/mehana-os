import {
  Archive,
  Clock,
  Pencil,
  RotateCcw,
  Tag,
  Target,
} from 'lucide-react';
import { Modal, ModalContent } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { GOAL_CATEGORY_LABELS } from '@/lib/constants';
import { formatLongDate } from '@/lib/dates';
import { formatMinutes } from '@/lib/metrics';
import type { LearningEntryWithTags } from '@/lib/services/learningService';

interface LearningEntryDetailModalProps {
  entry: LearningEntryWithTags | null;
  linkedGoalTitle?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (entry: LearningEntryWithTags) => void;
  onRequestArchive: (entry: LearningEntryWithTags) => void;
  onRestore: (entry: LearningEntryWithTags) => void;
}

export function LearningEntryDetailModal({
  entry,
  linkedGoalTitle,
  open,
  onOpenChange,
  onEdit,
  onRequestArchive,
  onRestore,
}: LearningEntryDetailModalProps) {
  if (!entry) return null;
  const isArchived = Boolean(entry.archived_at);

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent
        title={entry.title}
        description={formatLongDate(entry.entry_date)}
        className="max-w-2xl"
      >
        <div className="space-y-4">
          {/* Metadata badges */}
          <div className="flex flex-wrap items-center gap-2">
            {entry.category ? (
              <Badge tone="accent">{GOAL_CATEGORY_LABELS[entry.category]}</Badge>
            ) : (
              <Badge tone="outline">General</Badge>
            )}
            {entry.duration_minutes > 0 ? (
              <Badge tone="neutral" className="gap-1 font-mono">
                <Clock className="h-3 w-3" />
                {formatMinutes(entry.duration_minutes)}
              </Badge>
            ) : null}
            {linkedGoalTitle ? (
              <Badge tone="outline" className="gap-1">
                <Target className="h-3 w-3 text-primary" />
                {linkedGoalTitle}
              </Badge>
            ) : null}
            {isArchived ? <Badge tone="neutral">Archived</Badge> : null}
          </div>

          {/* Main notes */}
          <div className="space-y-1.5">
            <h4 className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Learning Notes
            </h4>
            <div className="whitespace-pre-wrap rounded-lg border border-border bg-surface p-4 text-sm leading-relaxed text-foreground/95">
              {entry.what_learned}
            </div>
          </div>

          {entry.problems_solved ? (
            <div className="space-y-1.5">
              <h4 className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Challenges / Problems Solved
              </h4>
              <div className="whitespace-pre-wrap rounded-lg border border-border bg-surface p-3 text-xs leading-relaxed text-foreground/90">
                {entry.problems_solved}
              </div>
            </div>
          ) : null}

          {entry.reflection ? (
            <div className="space-y-1.5">
              <h4 className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Reflection / Next Steps
              </h4>
              <div className="whitespace-pre-wrap rounded-lg border border-border bg-surface p-3 text-xs leading-relaxed text-foreground/90">
                {entry.reflection}
              </div>
            </div>
          ) : null}

          {/* Tags, Technologies & Skills */}
          {entry.tags.length > 0 ||
          entry.technologies.length > 0 ||
          entry.skills_acquired.length > 0 ? (
            <div className="space-y-3 rounded-lg border border-border bg-surface p-3.5 text-xs">
              {entry.tags.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Tag className="mr-1 h-3.5 w-3.5 text-muted-foreground" />
                  {entry.tags.map((tag) => (
                    <Badge key={tag.id} tone="outline">
                      #{tag.name}
                    </Badge>
                  ))}
                </div>
              ) : null}

              {entry.technologies.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11px] text-muted-foreground">
                    Technologies:
                  </span>
                  {entry.technologies.map((tech) => (
                    <Badge key={tech} tone="neutral">
                      {tech}
                    </Badge>
                  ))}
                </div>
              ) : null}

              {entry.skills_acquired.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11px] text-muted-foreground">
                    Skills:
                  </span>
                  {entry.skills_acquired.map((skill) => (
                    <Badge key={skill} tone="accent">
                      {skill}
                    </Badge>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Actions */}
          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
            {!isArchived ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    onOpenChange(false);
                    onRequestArchive(entry);
                  }}
                >
                  <Archive className="h-3.5 w-3.5" />
                  Archive
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    onOpenChange(false);
                    onEdit(entry);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit entry
                </Button>
              </>
            ) : (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  onOpenChange(false);
                  onRestore(entry);
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restore entry
              </Button>
            )}
          </div>
        </div>
      </ModalContent>
    </Modal>
  );
}
