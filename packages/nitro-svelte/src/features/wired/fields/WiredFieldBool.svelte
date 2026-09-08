<script lang="ts">
    type Props = {
        label: string;
        value: unknown;
        onchange: (value: boolean) => void;
    };

    const { label, value, onchange }: Props = $props();
</script>

<label class="switch">
    <input
        type="checkbox"
        checked={value === true}
        onchange={event => onchange(event.currentTarget.checked)}
    />
    <span>{label}</span>
</label>

<style>
    .switch {
        display: flex;
        align-items: center;
        gap: 6px;
        cursor: pointer;
    }

    .switch input {
        position: relative;
        width: 26px;
        height: 14px;
        margin: 0;
        border: 1px solid rgb(0 0 0 / 0.5);
        border-radius: 7px;
        background: rgb(255 255 255 / 0.15);
        cursor: pointer;
        appearance: none;
    }

    .switch input::after {
        content: '';
        position: absolute;
        top: 1px;
        left: 1px;
        width: 10px;
        height: 10px;
        border-radius: 5px;
        background: #ffffff;
        transition: left 0.1s;
    }

    .switch input:checked {
        background: #4b8c2e;
    }

    .switch input:checked::after {
        left: 13px;
    }
</style>
