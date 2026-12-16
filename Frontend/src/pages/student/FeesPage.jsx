import { Badge, Banner, Button, Card, CardHeader, DataTable, EmptyState, IconButton, QueryState, StatTile, useToast } from '@/components/ui';
import { ListItem, IconTile } from '@/components/common/ListItem';
import { PageHeader } from '@/components/layout/PageHeader';
import { useCheckoutFee, useMyFees } from '@/queries';
import { feesApi } from '@/api/endpoints';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { openFile } from '@/lib/download';
import { formatDate, formatINR } from '@/lib/format';

const STATUS = { paid: ['success', 'Paid'], due: ['warning', 'Due'], overdue: ['danger', 'Overdue'] };

export default function FeesPage() {
  const q = useMyFees();
  const checkout = useCheckoutFee();
  const toast = useToast();
  const isMobile = useIsMobile();

  const pay = (fee) =>
    checkout.mutate(fee._id, {
      onSuccess: (res) => {
        // Production: the API returns a hosted checkout URL from the payment gateway.
        if (res.checkoutUrl) window.location.assign(res.checkoutUrl);
        else toast.success('Payment successful', `Receipt ${res.receiptNo}`);
      },
      onError: (e) => toast.error('Payment couldn’t start', e.message),
    });

  const receipt = async (fee) => {
    try {
      const { url, filename } = await feesApi.receipt(fee._id);
      openFile(url, filename);
    } catch (e) {
      toast.error('Couldn’t download receipt', e.message);
    }
  };

  const action = (f) =>
    f.status === 'paid' ? (
      <IconButton icon="download" label={`Download receipt for ${f.title}`} size="sm" onClick={() => receipt(f)} />
    ) : (
      <Button variant="primary" size="sm" onClick={() => pay(f)} loading={checkout.isPending && checkout.variables === f._id}>
        Pay {formatINR(f.amount)}
      </Button>
    );

  return (
    <>
      <PageHeader title="Fees & payments" breadcrumbs={[{ label: 'Campus services' }, { label: 'Fees & payments' }]} description="Payments are processed securely by your institution’s payment gateway" />
      <QueryState query={q} rows={4}>
        {(d) => (
          <div className="stack">
            <div className="grid-2">
              <StatTile label="Outstanding" value={formatINR(d.summary.outstanding)} hint={d.summary.outstanding ? 'Pay before the due date to avoid late fees' : 'Nothing due'} />
              <StatTile label="Paid this year" value={formatINR(d.summary.paidThisYear)} />
            </div>
            {d.items.some((f) => f.status === 'overdue') && <Banner tone="danger">You have overdue fees. Late fees may apply — contact the accounts office if you need help.</Banner>}
            <Card clip>
              <CardHeader title="Fee items" />
              {d.items.length === 0 ? (
                <EmptyState icon="card" title="No fees" />
              ) : isMobile ? (
                d.items.map((f) => (
                  <ListItem key={f._id} leading={<IconTile icon="receipt" tone={f.status === 'paid' ? 'success' : 'warning'} />} title={f.title} subtitle={`${formatINR(f.amount)} · ${f.status === 'paid' ? `paid ${formatDate(f.paidAt)}` : `due ${formatDate(f.dueDate)}`}`} trailing={action(f)} />
                ))
              ) : (
                <DataTable
                  caption="Fee items"
                  rows={d.items}
                  columns={[
                    { key: 'title', header: 'Item', render: (f) => <span className="strong">{f.title}</span> },
                    { key: 'amount', header: 'Amount', align: 'right', render: (f) => <span className="num strong">{formatINR(f.amount)}</span> },
                    { key: 'due', header: 'Due date', nowrap: true, render: (f) => formatDate(f.dueDate) },
                    { key: 'status', header: 'Status', render: (f) => <Badge tone={STATUS[f.status][0]}>{f.status === 'paid' ? `Paid ${formatDate(f.paidAt)}` : STATUS[f.status][1]}</Badge> },
                    { key: 'receipt', header: 'Receipt', render: (f) => <span className="small muted">{f.receiptNo ?? '—'}</span> },
                    { key: 'action', header: <span className="sr-only">Action</span>, align: 'right', render: action },
                  ]}
                />
              )}
            </Card>
            <p className="small muted">Questions about fees? Contact the accounts office. Receipts are also emailed after every payment.</p>
          </div>
        )}
      </QueryState>
    </>
  );
}
