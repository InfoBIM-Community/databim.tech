/**
 * The title of a project, as the name of its IfcProject makes it: the name, without the spaces around it.
 *
 * `infobim project --update 'title=<title>'` takes its assignments separated by commas, with no way to escape one, so a name with a comma
 * cannot be a title; and a title with nothing in it leaves the container with no name to open it by.
 *
 * Raises:
 *   Error: the name cannot be a title.
 */
export const projectTitleOf = (name: string): string => {
  const title = name.trim();
  if (!title) throw new Error('The name of the project cannot be empty: it is the title the project is opened by.');
  if (title.includes(',')) throw new Error('The name of the project cannot have a comma: it is the title of the project, and the command that changes it takes its assignments separated by commas.');
  return title;
};
