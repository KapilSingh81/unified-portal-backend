import { sequelize } from "../../config/db.config.js";
import {
  user_profile,
  customer_invoices,
  customer_invoices_details,
  customer_invoices_products,
  order_line_master,
  portal_device_master,
} from "../../models/index.js";

export const generateBillingInvoice = async (dto, actor) => {
  if (!dto.customer_id || !dto.shipping_id || !dto.net_amount || !Array.isArray(dto.ProductList) || !dto.ProductList.length) {
    return { status: 400, message: "customer_id, shipping_id, net_amount and ProductList are required" };
  }
  const profile = await user_profile.findOne({ where: { user_id: dto.customer_id }, raw: true });
  const now = new Date();

  const invoice = await sequelize.transaction(async (transaction) => {
    const inv = await customer_invoices.create(
      {
        company_id: actor.companyId,
        customer_id: dto.customer_id,
        invoice_date: dto.invoice_date ? new Date(dto.invoice_date) : now,
        gross_amount: Number(dto.gross_amount || 0),
        total_discount: Number(dto.total_discount || 0),
        total_amount: Number(dto.total_amount || 0),
        cgst_amount: Number(dto.cgst_amount || 0),
        sgst_amount: Number(dto.sgst_amount || 0),
        igst_amount: Number(dto.igst_amount || 0),
        total_tax_amount: Number(dto.total_tax_amount || 0),
        net_amount: Number(dto.net_amount),
        is_intra_state: Boolean(dto.is_intra_state),
        created_date: now,
        created_by: actor.userId,
        invoice_discount: 0,
        final_amount: 0,
        customer_state_id: profile?.pk_state_id ?? 0,
        invoice_no: "",
        shipping_id: Number(dto.shipping_id),
      },
      { transaction }
    );

    const yyyymmdd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
    const invNo = `INV-${yyyymmdd}-${String(inv.invoice_id).padStart(6, "0")}`;
    await inv.update({ invoice_no: invNo }, { transaction });

    if (dto.SubInvoice) {
      const s = dto.SubInvoice;
      await customer_invoices_details.create(
        {
          invoice_id: inv.invoice_id,
          product_id: Number(s.product_id || 0),
          quantity: Number(s.quantity || 0),
          unit_price: Number(s.unit_price || 0),
          net_amt: Number(s.net_amt || 0),
          discount_pct: Number(s.discount_pct || 0),
          discount_amt: Number(s.discount_amt || 0),
          taxable_value: Number(s.taxable_value || 0),
          cgst_pct: Number(s.cgst_pct || 0),
          cgst_amt: Number(s.cgst_amt || 0),
          sgst_pct: Number(s.sgst_pct || 0),
          sgst_amt: Number(s.sgst_amt || 0),
          igst_pct: Number(s.igst_pct || 0),
          igst_amt: Number(s.igst_amt || 0),
          total_item_amt: Number(s.total_item_amt || 0),
          hsn_code: s.hsn_code || "",
          fk_gst_id: Number(s.fk_gst_id || 0),
          created_date: now,
          created_by: actor.userId,
        },
        { transaction }
      );
    }

    for (const p of dto.ProductList) {
      const targetUserId = p.customer_id || dto.customer_id;
      await customer_invoices_products.create(
        { invoice_id: inv.invoice_id, customer_id: targetUserId, product_id: Number(p.product_id) },
        { transaction }
      );
      await order_line_master.create(
        {
          company_id: actor.companyId,
          fk_order_header_id: 2,
          order_for: 1,
          fk_device_id: Number(p.product_id),
          creation_time: now,
          last_update_on: now,
          fk_request_id: inv.invoice_id,
          Issued_by: actor.userId,
          fk_device_type_id: null,
          from_user_id: actor.userId,
          to_user_id: targetUserId,
          issue_type: "INVOICE",
        },
        { transaction }
      );
    }

    return inv;
  });

  return { status: 201, message: `Invoice Created: ${invoice.invoice_no}`, data: invoice };
};

export const billingItemIssue = async (dto, actor) => {
  if (!dto.customer_id || !dto.request_id || !Array.isArray(dto.ItemList) || !dto.ItemList.length) {
    return { status: 400, message: "customer_id, request_id and ItemList are required" };
  }
  const now = new Date();
  let count = 0;
  await sequelize.transaction(async (transaction) => {
    for (const item of dto.ItemList) {
      const devId = Number(item.device_id || item.product_id || item);
      const dev = await portal_device_master.findByPk(devId, { raw: true, transaction });
      await order_line_master.create(
        {
          company_id: dev?.company_id || actor.companyId,
          fk_order_header_id: 2,
          order_for: 1,
          fk_device_id: devId,
          creation_time: now,
          last_update_on: now,
          fk_request_id: Number(dto.request_id),
          Issued_by: actor.userId,
          fk_device_type_id: dev?.fk_device_type_id ?? null,
          from_user_id: dev?.user_id || actor.userId,
          to_user_id: dto.customer_id,
          issue_type: "ISSUE",
        },
        { transaction }
      );
      count++;
    }
  });
  return { status: 201, message: `${count} item(s) issued successfully`, data: { issued: count } };
};
