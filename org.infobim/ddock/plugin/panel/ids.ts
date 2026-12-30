import { makeFilePanel } from '@/ontobdc/shared/adapter/file-panel';
import { makeRuleEditor } from '@/addon/org.infobim/ddock/adapter/rule-editor';
import '@/addon/org.infobim/ddock/domain/model/event';

export default makeFilePanel({
  prefix: 'ids',
  className: 'rules-panel',
  closedEvent: 'presentation.main.ids.closed',
  render: async (_file, element, item) => {
    const editor = makeRuleEditor(item);
    element.append(editor.element);
    return () => editor.dispose();
  },
});
