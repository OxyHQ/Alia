import { GroupedSection, GroupedSectionItem } from '@oxy.so/bloom/grouped-section';
import type { ReactNode } from 'react';

/**
 * A settings card: Bloom's `GroupedSection`, drawn with hairlines between its rows and no margin
 * of its own, since a settings page already spaces its sections.
 */
export function SettingsGroup({ children }: { children: ReactNode }) {
  return (
    <GroupedSection separator="line" style={{ marginBottom: 0 }}>
      {children}
    </GroupedSection>
  );
}

/**
 * One label and control row of a {@link SettingsGroup}. The label and description are read whole,
 * and a control too wide to leave the label room wraps under it.
 */
export function SettingsItem({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <GroupedSectionItem
      title={label}
      titleNumberOfLines={0}
      description={description}
      descriptionLines={0}
      rightElement={children}
      wrapControl
    />
  );
}
