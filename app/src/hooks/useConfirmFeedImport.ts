import { useActionEffect } from '@/hooks/useActionEffect';
import { useConfirm } from '@/hooks/useConfirm';
import { restoreFeedBackup } from '@/store/feed';
import { beginFeedImport } from '@/store/settings';
import { useTranslate } from '@tolgee/react';
import { useDispatch } from 'react-redux';

export function useConfirmFeedImport() {
  const { t } = useTranslate();
  const dispatch = useDispatch();
  const confirm = useConfirm();
  useActionEffect(beginFeedImport, (action) =>
    confirm({
      title: t('feed.import_data.confirm.title'),
      message: t('feed.import_data.confirm.body'),
      okText: t('generic.import.button'),
      cancelText: t('feed.dont_import.button'),
      onOk: () => dispatch(restoreFeedBackup({ ...action.payload, fromUserAction: true })),
    }),
  );
}
