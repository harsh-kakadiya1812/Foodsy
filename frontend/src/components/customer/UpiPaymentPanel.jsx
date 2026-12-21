import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode } from 'lucide-react';
import { confirmUpiIntent, updateOrderPayment } from '../../api/api';

export default function UpiPaymentPanel({
  order,
  upiUri,
  upiPayee = null,
  isIntent = false,
  onSuccess,
  footer,
}) {
  const [upiRef, setUpiRef] = useState('');
  const [confirmingPayment, setConfirmingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState(null);

  const handleSubmitUtr = async (e) => {
    e.preventDefault();
    if (!order) return;

    const trimmedUtr = upiRef.trim();
    if (!/^\d{12}$/.test(trimmedUtr)) {
      setPaymentError('Please enter a valid 12-digit numeric UPI Transaction Reference (UTR).');
      return;
    }

    setPaymentError(null);
    setConfirmingPayment(true);
    try {
      const submitFn = isIntent ? confirmUpiIntent : updateOrderPayment;
      const data = await submitFn(order._id, {
        upiTransactionRef: trimmedUtr,
        paymentRef: order.paymentRef,
      });
      onSuccess(data.order);
    } catch (err) {
      setPaymentError(err.message || 'Failed to verify transaction reference');
    } finally {
      setConfirmingPayment(false);
    }
  };

  return (
    <>
      <div className="text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-orange-50 text-orange-600 mb-3">
          <QrCode className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold text-gray-900">Complete UPI Payment</h2>
        <p className="text-sm text-gray-500 mt-1">
          Pay <span className="font-bold text-gray-900">₹{order.total}</span> using any UPI app and
          submit your 12-digit UTR to place{' '}
          {isIntent ? (
            'your order'
          ) : (
            <>
              order{' '}
              <span className="font-mono font-semibold text-gray-700">
                #{order._id.slice(-6).toUpperCase()}
              </span>
            </>
          )}
          .
        </p>

        {upiUri ? (
          <div className="inline-flex p-4 mt-5 bg-white border-2 border-gray-100 rounded-2xl shadow-sm">
            <QRCodeSVG value={upiUri} size={200} />
          </div>
        ) : (
          <div className="mt-5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-800">
            This restaurant has not configured a UPI ID yet. Please switch to Cash on Delivery.
          </div>
        )}

        {upiPayee?.upiId && (
          <p className="mt-3 text-xs text-gray-600">
            Paying to:{' '}
            <span className="font-semibold text-gray-900">{upiPayee.name || 'Restaurant'}</span>{' '}
            (<span className="font-mono font-semibold text-gray-800">{upiPayee.upiId}</span>)
          </p>
        )}

        {order.paymentRef && (
          <p className={`${upiPayee?.upiId ? 'mt-1' : 'mt-3'} text-xs text-gray-500`}>
            Payment Ref:{' '}
            <span className="font-mono font-semibold text-gray-800">{order.paymentRef}</span>
          </p>
        )}
      </div>

      {paymentError && (
        <div className="mt-5 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
          {paymentError}
        </div>
      )}

      <form onSubmit={handleSubmitUtr} className="mt-6 space-y-3">
        <label className="block text-xs font-semibold text-gray-700">
          Enter 12-Digit UPI Transaction Reference / UTR
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            inputMode="numeric"
            pattern="\d{12}"
            maxLength={12}
            value={upiRef}
            onChange={(e) => setUpiRef(e.target.value.replace(/\D/g, ''))}
            placeholder="e.g. 412345678901"
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-orange-400"
            required
          />
          <button
            type="submit"
            disabled={confirmingPayment || !upiUri}
            className="px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {confirmingPayment ? 'Verifying...' : 'Verify & Place Order'}
          </button>
        </div>
      </form>

      {footer && (
        <div className="mt-4 pt-4 border-t border-gray-100">{footer}</div>
      )}
    </>
  );
}
