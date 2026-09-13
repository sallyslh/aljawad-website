"""add version columns and order idempotency key

Revision ID: 55a47c8e1539
Revises: 546aab434430
Create Date: 2026-09-12 21:46:47.898140

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '55a47c8e1539'
down_revision: Union[str, Sequence[str], None] = '546aab434430'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # server_default='1' (not just the model's application-side default=1)
    # so the ALTER succeeds against the orders/requests rows that already
    # exist — a NOT NULL column with no default can't be added to a
    # populated table.
    op.add_column('orders', sa.Column('version', sa.Integer(), nullable=False, server_default='1'))
    op.add_column('orders', sa.Column('idempotency_key', sa.String(), nullable=True))
    op.create_unique_constraint('uq_orders_idempotency_key', 'orders', ['idempotency_key'])
    op.add_column('requests', sa.Column('version', sa.Integer(), nullable=False, server_default='1'))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('requests', 'version')
    op.drop_constraint('uq_orders_idempotency_key', 'orders', type_='unique')
    op.drop_column('orders', 'idempotency_key')
    op.drop_column('orders', 'version')
