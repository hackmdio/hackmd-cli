import type {
  CommentPermissionType,
  CreateNoteOptions,
  NotePermissionRole,
} from '@hackmd/api'

import {Flags} from '@oclif/core'
import * as fs from 'node:fs'

import HackMDCommand from '../../command'
import {
  commentPermission,
  editor,
  noteContent,
  noteDescription,
  notePermission,
  noteTags,
  noteTitle,
  parentFolderId,
} from '../../flags'
import {openEditor} from '../../open-editor'
import {checkTableOptions, table, tableFlags} from '../../table'
import {safeStdinRead, temporaryMD} from '../../utils'

export default class CreateCommand extends HackMDCommand {
  static description = 'Create a note'
  static examples = [
    `$ hackmd-cli notes create --content='# A new note' --readPermission=owner --writePermission=owner --commentPermission=disabled
ID                     Title                            User Path               Team Path
────────────────────── ──────────────────────────────── ────────────────────── ────────
raUuSTetT5uQbqQfLnz9lA A new note                       gvfz2UB5THiKABQJQnLs6Q null     `,

    [
      '$ hackmd-cli notes create ',
      '--parentFolderId=fc7a3d48-4a07-4cbf-bf4f-e65dd896e01c ',
      "--content='# A new note' --readPermission=owner ",
      '--writePermission=owner --commentPermission=disabled\n',
      'ID                     Title                            User Path               Team Path\n',
      '────────────────────── ──────────────────────────────── ────────────────────── ────────\n',
      'raUuSTetT5uQbqQfLnz9lA A new note                       gvfz2UB5THiKABQJQnLs6Q null     ',
    ].join(''),

    'Or you can pipe content via Unix pipeline:',
    'cat README.md | hackmd-cli notes create',
    "hackmd-cli notes create --title='My note' --description='Short summary'",
  ]
  static flags = {
    commentPermission,
    content: noteContent,
    description: noteDescription,
    editor,
    help: Flags.help({char: 'h'}),
    parentFolderId,
    readPermission: notePermission(),
    tags: noteTags,
    title: noteTitle,
    writePermission: notePermission(),
    ...tableFlags(),
  }

  async run() {
    const {flags} = await this.parse(CreateCommand)
    const columns = {
      id: {
        header: 'ID',
      },
      tags: {
        get: (row: object) => ('tags' in row && Array.isArray(row.tags) ? row.tags : []).join(', '),
      },
      teamPath: {
        header: 'Team path',
      },
      title: {},
      userPath: {
        header: 'User path',
      },
    }
    checkTableOptions(columns, flags)

    const pipeString = safeStdinRead()

    const options: CreateNoteOptions & {tags?: string[]} = {
      commentPermission: flags.commentPermission as CommentPermissionType,
      content: pipeString || flags.content,
      description: flags.description,
      parentFolderId: flags.parentFolderId,
      readPermission: flags.readPermission as NotePermissionRole,
      title: flags.title,
      writePermission: flags.writePermission as NotePermissionRole,
    }

    if (flags.tags !== undefined) {
      options.tags = flags.tags.split(',').map((t: string) => t.trim()).filter(Boolean)
    }

    if (flags.editor) {
      try {
        const mdFile = temporaryMD()
        await openEditor(mdFile)

        options.content = fs.readFileSync(mdFile).toString()
      } catch (error) {
        this.error(error as Error)
      }
    }

    try {
      const APIClient = await this.getAPIClient()
      const note = await APIClient.createNote(options as CreateNoteOptions)

      table([note], columns, {
        printLine: this.log.bind(this),
        ...flags,
      })
    } catch (error) {
      this.log('Create note failed')
      this.error(error as Error)
    }
  }
}
