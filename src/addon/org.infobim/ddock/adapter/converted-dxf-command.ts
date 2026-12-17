import { quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { ContainerFileRepository } from '@/ontobdc/shared/adapter/container-file-repository';
import { ContainerRepository } from '@/ontobdc/shared/adapter/container-repository';
import { eventBus } from '@/ontobdc/shared/adapter/event-bus';
import { convertDwgToDxf } from '@/addon/org.infobim/ddock/adapter/viewer/dwg-convert';

/** Where the DXF of a DWG waits, inside the container, for the command to read it. It is removed afterwards. */
const CONVERTED_DIRECTORY = '.__infobim__/tmp';

/**
 * Runs an `infobim drawing` command on a drawing. A DXF is what the command reads, so `base` runs as it is. The command cannot
 * convert a DWG, so a DWG is converted here, in the browser, and its DXF is handed in with `--dxf`; it waits in the container only
 * for as long as the command takes, and nothing of it is kept.
 */
export async function requestDrawingCommand(item: string, base: string, source: string): Promise<void> {
  if (!/\.dwg$/i.test(item)) {
    await requestCommand(base, source);
    return;
  }
  const folder = ContainerRepository.getInstance().get()?.folder;
  if (!folder) throw new Error('There is no open container to run the command in.');
  const repository = ContainerFileRepository.of(folder);
  const converted = `${CONVERTED_DIRECTORY}/${crypto.randomUUID()}.dxf`;
  await repository.write(converted, await convertDwgToDxf(await repository.file(item)));
  // The runtime keeps a copy of the folder: it is told the file is there for the command to find it, and that it is gone after.
  eventBus.publish('presentation.python.mount.invalidated', source, { paths: [converted] });
  try {
    await requestCommand(`${base} --dxf ${quoted(converted)}`, source);
  } finally {
    await repository.delete(converted);
    eventBus.publish('presentation.python.mount.invalidated', source, { paths: [converted] });
  }
}
