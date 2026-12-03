import { useEmailAlerts } from '@/features/notifications/runtime/use-email-alerts';
import { SettingsRowsSkeleton } from '@/shared/ui/skeletons';
import { useTranslation } from '@/shared/i18n/use-translation';
import { SettingsGroup, SettingsItem } from '@/shared/ui/settings-group';
import { SettingsSection } from '@oxy.so/bloom/settings-modal';
import { Switch } from '@oxy.so/bloom/switch';
import { View } from 'react-native';

/** This page's own strings. */
const K = 'settings.assistant.proactive';

/**
 * When Alia may write first.
 *
 * Today one thing: an important email, about the person's own Inbox. A gemie's own mailbox is a
 * switch in Gemies. On by default; the limits (three a day, none while the last two are
 * unanswered) are the same for everybody and not a setting.
 */
export function ProactiveSection() {
  const { t } = useTranslation();
  const { alerts, loading, failed, setEnabled } = useEmailAlerts();

  if (loading) {
    return <SettingsRowsSkeleton control="switch" />;
  }
  if (failed || !alerts) {
    return (
      <SettingsGroup>
        <SettingsItem label={t(`${K}.loadFailed`)} />
      </SettingsGroup>
    );
  }

  return (
    <View className="w-full gap-6">
      <SettingsSection label={t(`${K}.emailTitle`)}>
        <SettingsGroup>
          <SettingsItem
            label={t(`${K}.aliaEmailLabel`)}
            description={t(`${K}.aliaEmailDescription`)}
          >
            <Switch
              accessibilityLabel={t(`${K}.aliaEmailLabel`)}
              checked={alerts.alia.enabled}
              onCheckedChange={setEnabled}
            />
          </SettingsItem>
        </SettingsGroup>
      </SettingsSection>

      <SettingsGroup>
        <SettingsItem label={t(`${K}.limitsLabel`)} description={t(`${K}.limitsDescription`)} />
      </SettingsGroup>
    </View>
  );
}
