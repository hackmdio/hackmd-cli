import {expect} from 'chai'

import CreateFolder from '../src/commands/folders/create'
import CreateNote from '../src/commands/notes/create'
import CreateTeamFolder from '../src/commands/team-folders/create'
import CreateTeamNote from '../src/commands/team-notes/create'

const created = {id: 'new-id', name: 'foo', title: 'foo'}
const commands = [
  {
    Command: CreateNote, flags: {title: 'foo'}, label: 'notes create', method: 'createNote', valid: 'Title=foo',
  },
  {
    Command: CreateTeamNote, flags: {teamPath: 'demo', title: 'foo'}, label: 'team-notes create', method: 'createTeamNote', valid: 'Title=foo',
  },
  {
    Command: CreateFolder, flags: {name: 'foo'}, label: 'folders create', method: 'createFolder', valid: 'Name=foo',
  },
  {
    Command: CreateTeamFolder, flags: {name: 'foo', teamPath: 'demo'}, label: 'team-folders create', method: 'createTeamFolder', valid: 'Name=foo',
  },
]

async function run({Command, flags, method}: typeof commands[number], filter: string) {
  const lines: string[] = []
  let writes = 0
  let message = ''
  const command = {
    error(error: Error | string): never {
      throw typeof error === 'string' ? new Error(error) : error
    },
    getAPIClient: async () => ({
      async [method]() {
        writes++
        return created
      },
    }),
    log: (line = '') => lines.push(line),
    parse: async () => ({flags: {...flags, filter}}),
  }

  try {
    await Command.prototype.run.call(command as never)
  } catch (error) {
    message = (error as Error).message
  }

  return {lines, message, writes}
}

describe('Create commands with --filter', () => {
  for (const command of commands) {
    it(`${command.label} rejects an invalid filter before creating anything`, async () => {
      for (const filter of ['missing=foo', 'foo', 'ID=', 'ID=[']) {
        // eslint-disable-next-line no-await-in-loop
        const result = await run(command, filter)
        expect(result.writes, filter).to.equal(0)
        expect(result.message, filter).to.not.equal('')
      }
    })

    it(`${command.label} still creates once and prints the result with a valid filter`, async () => {
      const result = await run(command, command.valid)
      expect(result.message).to.equal('')
      expect(result.writes).to.equal(1)
      expect(result.lines.join('\n')).to.include('new-id')
    })
  }
})
