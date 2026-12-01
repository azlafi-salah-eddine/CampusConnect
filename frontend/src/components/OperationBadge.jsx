import Badge from './Badge'
import { operationStatus } from '../utils/operations'
export default function OperationBadge({ status }) {
  const meta = operationStatus(status)
  return <Badge tone={meta.tone} dot>{meta.label}</Badge>
}
