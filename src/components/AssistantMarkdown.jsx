import { parseAssistantMarkdown } from '../utils/assistantMarkdown.js'

function InlineContent({ tokens }) {
  return tokens.map((token, index) => {
    if (token.type === 'lineBreak') return <br key={index} />
    if (token.type === 'strong') return <strong key={index}>{token.value}</strong>
    if (token.type === 'emphasis') return <em key={index}>{token.value}</em>
    if (token.type === 'code') return <code key={index}>{token.value}</code>
    return <span key={index}>{token.value}</span>
  })
}

function AssistantMarkdown({ content }) {
  const blocks = parseAssistantMarkdown(content)
  return <div className="ai-formatted-message">
    {blocks.map((block, index) => {
      if (block.type === 'heading') {
        const Heading = `h${Math.min(block.level + 1, 6)}`
        return <Heading className={`ai-markdown-heading level-${block.level}`} key={index}><InlineContent tokens={block.tokens} /></Heading>
      }
      if (block.type === 'list') {
        const List = block.ordered ? 'ol' : 'ul'
        return <List className="ai-markdown-list" key={index}>{block.items.map((tokens, itemIndex) => <li key={itemIndex}><InlineContent tokens={tokens} /></li>)}</List>
      }
      return <p className="ai-markdown-paragraph" key={index}><InlineContent tokens={block.tokens} /></p>
    })}
  </div>
}

export default AssistantMarkdown
