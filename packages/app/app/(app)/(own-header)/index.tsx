import { ChatWorkspace } from '@/features/chat/ui/chat-workspace';
import { ConversationScreen } from '@/features/chat/ui/conversation-screen';
import { WelcomeIntro } from '@/features/chat/ui/welcome-intro';
import { mayHoldSession } from '@/shared/platform/stored-session';
import { PageHead } from '@/shared/seo/page-head';
import { useReplaceStaticPage } from '@/shared/seo/static-page';
import { useAuth } from '@oxy.so/services/ui/client';
import { AiChatHeader } from '@oxy.so/bloom/ai-chat';
import { Text } from '@oxy.so/bloom/typography';
import { useCallback, useState } from 'react';

/**
 * The new-chat screen: the conversation screen with no conversation yet. Its first turn creates
 * one, and the route is replaced by that conversation's.
 */
const ChatPage = () => {
  const { isAuthenticated, isAuthResolved } = useAuth();

  /**
   * Signed out means the intro, every time — not only on a first visit. Whether a person has met
   * Alia is not a fact about their browser's storage; it is whether they have an account.
   *
   * Somebody with no session to resolve is signed out from the first frame: on the web the intro
   * is alia.onl's home page, and it takes over from the Worker's words without a chat screen in
   * between. With a stored session it waits for `isAuthResolved`, so a cold boot never flashes it.
   * Once showing it is latched by `introState`: the intro signs the user in while its exit is
   * still playing, and letting `isAuthenticated` flip the gate mid-animation would tear it off.
   */
  const [maySignIn] = useState(mayHoldSession);
  const [introState, setIntroState] = useState<'idle' | 'showing' | 'done'>('idle');
  if (introState === 'idle' && !isAuthenticated && (isAuthResolved || !maySignIn)) {
    setIntroState('showing');
  }
  // A session the boot turns up by itself, with the intro already there, was not signed in
  // through it: the chat is theirs.
  const [resolved, setResolved] = useState(isAuthResolved);
  if (!resolved && isAuthResolved) {
    setResolved(true);
    if (isAuthenticated) setIntroState('done');
  }
  useReplaceStaticPage();
  const handleIntroDismissed = useCallback(() => setIntroState('done'), []);

  return (
    <>
      <PageHead path="/" />
      {introState === 'showing' ? (
        <WelcomeIntro onDismissed={handleIntroDismissed}>
          {(intro) => (
            <ChatWorkspace
              // Not a title: the intro's headline is this page's one heading.
              header={
                <AiChatHeader>
                  <Text>Alia</Text>
                </AiChatHeader>
              }
              background={intro.background}
            >
              {intro.content}
            </ChatWorkspace>
          )}
        </WelcomeIntro>
      ) : (
        <ConversationScreen />
      )}
    </>
  );
};

export default ChatPage;
