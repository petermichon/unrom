import { useMemo } from "react";
import type {
  ColumnDef,
  SortingState,
  VisibilityState,
} from "@tanstack/react-table";
import { Link } from "react-router";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar";
import { DataTableViewOptions } from "@/components/data-table/data-table-view-options";
import { SearchInput } from "@/components/SearchInput";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import type { DeviceSummary } from "@/lib/types";
import { useTableUrlState } from "@/lib/use-table-url-state";
import { PackageOpen } from "lucide-react";

const MOBILE_HIDDEN = new Set(["codename"]);
const columnClassName = (id: string) =>
  MOBILE_HIDDEN.has(id) ? "hidden md:table-cell" : undefined;

// Module-level so the table state keeps its identity between renders.
const DEFAULT_SORTING: SortingState = [{ id: "name", desc: false }];
const SORTABLE = ["name", "codename"] as const;
const HIDEABLE = ["name", "codename"] as const;
const ALWAYS_HIDDEN: VisibilityState = { search: false };

interface Props {
  devices: DeviceSummary[];
}

export default function RomDevicesTable({ devices }: Props) {
  const {
    sorting,
    onSortingChange,
    columnVisibility,
    onColumnVisibilityChange,
  } = useTableUrlState({
    sortable: SORTABLE,
    hideable: HIDEABLE,
    defaultSorting: DEFAULT_SORTING,
    alwaysHidden: ALWAYS_HIDDEN,
  });

  const columns = useMemo<ColumnDef<DeviceSummary>[]>(
    () => [
      {
        id: "search",
        accessorFn: (row) =>
          [row.name, row.codename, row.vendor].filter(Boolean).join(" "),
        filterFn: "includesString",
        enableSorting: false,
        enableHiding: false,
        cell: () => null,
      },
      {
        id: "name",
        accessorFn: (row) => row.name ?? row.codename,
        meta: { title: "Device" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Device" />
        ),
        cell: ({ row }) => {
          const name = row.original.name ?? row.original.codename;
          return (
            <div
              id={`device-${row.original.vendor}-${row.original.codename}`}
              className="flex min-w-0 scroll-mt-24 flex-col"
            >
              <Link
                to={`/devices/${row.original.vendor}/${row.original.codename}`}
                prefetch="intent"
                title={name}
                className="w-fit max-w-full truncate font-medium hover:underline"
              >
                {name}
              </Link>
              <span className="truncate font-mono text-xs text-muted-foreground md:hidden">
                {row.original.codename}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: "codename",
        meta: { title: "Codename" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Codename" />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.codename}
          </span>
        ),
      },
    ],
    [],
  );

  if (devices.length === 0) {
    return (
      <Empty className="h-64">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <PackageOpen />
          </EmptyMedia>
          <EmptyTitle>No device data yet</EmptyTitle>
          <EmptyDescription>
            unrom tracks this ROM but holds no build data for it. Discontinued
            projects often lose their device list.{" "}
            <Link to="/roms" prefetch="intent">
              Browse ROMs that do have device data
            </Link>
            .
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <DataTable
      label="Devices supported by this ROM"
      columns={columns}
      data={devices}
      columnClassName={columnClassName}
      columnWidths={{ name: "md:w-[62%]", codename: "md:w-[38%]" }}
      paginate={false}
      tableClassName="md:min-w-[36rem]"
      sorting={sorting}
      onSortingChange={onSortingChange}
      columnVisibility={columnVisibility}
      onColumnVisibilityChange={onColumnVisibilityChange}
      toolbar={(table) => (
        <DataTableToolbar>
          <SearchInput
            id="rom-devices-search"
            value={
              (table.getColumn("search")?.getFilterValue() as string) ?? ""
            }
            onValueChange={(value) =>
              table.getColumn("search")?.setFilterValue(value)
            }
            placeholder="Filter devices…"
            ariaLabel="Filter devices"
          />
          {table.getState().columnFilters.length > 0 && (
            <Button variant="ghost" onClick={() => table.resetColumnFilters()}>
              Reset
            </Button>
          )}
          <DataTableViewOptions table={table} />
          {table.getFilteredRowModel().rows.length <
            table.getCoreRowModel().rows.length && (
            <span
              role="status"
              aria-live="polite"
              className="ml-auto shrink-0 text-xs text-muted-foreground tabular-nums"
            >
              {table.getFilteredRowModel().rows.length} of{" "}
              {table.getCoreRowModel().rows.length} devices
            </span>
          )}
        </DataTableToolbar>
      )}
    />
  );
}
